import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { WorkerMessage, JsonLines, type CaptureResult } from './protocol.js';
import type { Transport } from './network.js';

export const isolationImage = 'website-intelligence-extractor:isolated-alpha';
export function containerArguments(name: string) {
  const local = new URL('./seccomp.json', import.meta.url);
  const profile = fileURLToPath(existsSync(local) ? local : new URL('../../../isolation/seccomp.json', import.meta.url));
  return ['run', '--rm', '--pull=never', '-i', '--name', name, '--network', 'none', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--security-opt', `seccomp=${profile}`, '--read-only', '--tmpfs', '/tmp:rw,nosuid,size=256m', '--shm-size', '256m', '--pids-limit', '256', '--memory', '1g', '--cpus', '2', '--user', '1000:1000', isolationImage];
}
export async function isolationStatus() {
  const exec = promisify(execFile);
  try {
    const info = await exec('docker', ['info', '--format', '{{.OSType}}'], { timeout: 10000 });
    if (info.stdout.trim() !== 'linux') throw new Error('Linux-container mode required');
    await exec('docker', ['image', 'inspect', isolationImage], { timeout: 10000 });
    return { available: true, message: 'Docker and isolation image found; namespace probe runs on every capture.' };
  } catch { return { available: false, message: 'Isolation unavailable. Start Docker Desktop (Linux containers), then run pnpm isolation:build from the source checkout. Public capture is blocked.' }; }
}
export async function runIsolated(url: string, directory: string, transport: Transport, options: { signal?: AbortSignal; viewport?: 'desktop' | 'mobile'; colorScheme?: 'light' | 'dark'; screenshot?: boolean } = {}): Promise<CaptureResult> {
  const status = await isolationStatus(); if (!status.available) throw new Error(status.message);
  const name = `wie-${randomUUID()}`;
  const child = spawn('docker', containerArguments(name), { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  const writes: Promise<void>[] = []; let assetsBytes = 0; let ready = false; let result: CaptureResult | undefined; let stderr = '';
  const written = new Set<string>(); const ids = new Set<number>();
  return await new Promise((resolve, reject) => {
    let failed = false;
    const stopContainer = () => { const removal = spawn('docker', ['rm', '-f', name], { stdio: 'ignore', windowsHide: true }); removal.on('error', () => {}); };
    const fail = (error: Error) => { if (failed) return; failed = true; clearTimeout(timer); options.signal?.removeEventListener('abort', abort); stopContainer(); child.kill(); reject(error); };
    const abort = () => fail(new Error('Capture cancelled'));
    const timer = setTimeout(() => fail(new Error('Isolated capture deadline exceeded')), 60000);
    options.signal?.addEventListener('abort', abort, { once: true }); if (options.signal?.aborted) { abort(); return; }
    const send = (message: unknown) => { if (!failed && child.stdin.writable) child.stdin.write(JSON.stringify(message) + '\n'); };
    const lines = new JsonLines(value => {
      const message = WorkerMessage.parse(value);
      if (message.type === 'ready') {
        if (ready) throw new Error('Duplicate ready'); ready = true;
        send({ type: 'start', url, viewport: options.viewport ?? 'desktop', colorScheme: options.colorScheme ?? 'light', ...(options.screenshot ? { screenshot: true } : {}) }); return;
      }
      if (!ready || result) throw new Error('Invalid worker state');
      if (message.type === 'request') {
        if (ids.has(message.id) || ids.size >= 100) throw new Error('Worker request budget/duplicate ID'); ids.add(message.id);
        void transport.fetch(message.url, message.method).then(response => send({ type: 'response', id: message.id, status: response.status, headers: response.headers, bytes: response.body.toString('base64') }), error => send({ type: 'error', id: message.id, message: describeFailure(error) }));
      } else if (message.type === 'asset') {
        if (!/^media\/(images|fonts)\/[a-z0-9_-]+\.[a-z0-9]+$/.test(message.path) || written.has(message.path)) throw new Error('Invalid/duplicate worker asset path');
        const bytes = Buffer.from(message.bytes, 'base64'); assetsBytes += bytes.length;
        if (assetsBytes > 15000000 || written.size >= 500) throw new Error('Worker asset budget');
        written.add(message.path);
        const path = join(directory, message.path);
        const write = mkdir(dirname(path), { recursive: true }).then(() => writeFile(path, bytes, { flag: 'wx' })); writes.push(write); void write.catch(fail);
      } else if (message.type === 'error') throw new Error(message.message);
      else { result = message; child.stdin.end(); }
    });
    child.stdout.setEncoding('utf8'); child.stdout.on('data', (chunk: string) => { try { lines.push(chunk); } catch (error) { fail(error instanceof Error ? error : new Error(String(error))); } });
    child.stderr.setEncoding('utf8'); child.stderr.on('data', (chunk: string) => { if (stderr.length < 4000) stderr += chunk.slice(0, 4000 - stderr.length); });
    child.on('error', fail); child.stdin.on('error', fail);
    child.on('close', code => {
      if (failed) return;
      clearTimeout(timer); options.signal?.removeEventListener('abort', abort);
      if (code !== 0 || !result) { fail(new Error(`Isolated worker failed (${code}): ${stderr}`)); return; }
      const completed = result;
      if (completed.resources.some(resource => !written.has(resource.localPath))) { fail(new Error('Worker omitted asset')); return; }
      void Promise.all(writes).then(() => resolve(completed), fail);
    });
  });
}

/** Host-controlled, fixed vocabulary: the untrusted worker never receives raw error text, but people get an actionable reason. */
export function describeFailure(error: unknown): string {
  const text = error instanceof Error ? error.message : '';
  if (/non-public|resolves to/i.test(text)) return 'blocked: destination is not a public internet address';
  if (/Decoded response byte|Response wire-byte|Response byte budget/i.test(text)) return 'skipped: file is larger than the per-file size limit (1 MB)';
  if (/Aggregate download budget/i.test(text)) return 'skipped: the total download limit for this capture (10 MB) was already used up';
  if (/budget exceeded|Request budget/i.test(text)) return 'skipped: total request or size limit reached';
  if (/method/i.test(text)) return 'blocked: only GET and HEAD requests are ever sent';
  if (/Target protection|rate-limit/i.test(text)) return 'stopped: the site answered 401/403/429, so capture backed off';
  if (/deadline|abort|timeout|timed out/i.test(text)) return 'failed: timed out or capture was stopped';
  if (/encoding/i.test(text)) return 'skipped: unsupported response encoding';
  if (/port|credential|protocol|URL/i.test(text)) return 'blocked: URL form is not permitted (port, credentials or scheme)';
  return 'failed: network error';
}
