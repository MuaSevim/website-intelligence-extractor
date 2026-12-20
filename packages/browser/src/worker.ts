import { networkInterfaces, tmpdir } from 'node:os';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { connect } from 'node:net';
import { Budgets } from '../../core/src/schemas.js';
import { capturePage } from './capture.js';
import { HostMessage, JsonLines } from './protocol.js';
import type { ResponseData, Transport } from './network.js';

function send(value: unknown) { process.stdout.write(JSON.stringify(value) + '\n'); }
async function verifyNamespace() {
  if (process.platform !== 'linux' || Object.values(networkInterfaces()).flat().some(address => address && !address.internal)) throw new Error('Worker requires a network-none Linux namespace');
  await new Promise<void>((resolve, reject) => {
    const socket = connect({ host: '192.0.2.1', port: 80, timeout: 500 });
    socket.once('connect', () => { socket.destroy(); reject(new Error('Unexpected network egress')); });
    socket.once('timeout', () => { socket.destroy(); reject(new Error('Isolation probe timed out instead of failing closed')); });
    socket.once('error', (error: NodeJS.ErrnoException) => { if (['ENETUNREACH', 'EHOSTUNREACH'].includes(error.code ?? '')) resolve(); else reject(error); });
  });
}
const callbacks = new Map<number, { resolve: (response: ResponseData) => void; reject: (error: Error) => void }>();
let sequence = 0; let started = false;
const transport: Transport = {
  budgets: Budgets.parse({}),
  fetch: (url, method) => new Promise((resolve, reject) => {
    const id = sequence++;
    if (id >= 100 || !['GET', 'HEAD'].includes(method)) { reject(new Error('Request budget exceeded or method not allowed')); return; }
    callbacks.set(id, { resolve, reject }); send({ type: 'request', id, url, method });
  })
};
const input = new JsonLines(value => {
  const message = HostMessage.parse(value);
  if (message.type === 'start') {
    if (started) throw new Error('Duplicate start'); started = true;
    void (async () => {
      const directory = await mkdtemp(join(tmpdir(), 'wie-worker-'));
      try {
        const result = await capturePage(message.url, directory, { transport, policy: 'public', viewport: message.viewport, colorScheme: message.colorScheme, screenshot: message.screenshot });
        for (const path of new Set(result.resources.map(resource => resource.localPath))) send({ type: 'asset', path, bytes: (await readFile(join(directory, path))).toString('base64') });
        send({ type: 'result', ...result });
      } finally { await rm(directory, { recursive: true, force: true }); process.stdin.destroy(); }
    })().catch(error => { send({ type: 'error', message: String(error).slice(0, 4000) }); process.exitCode = 1; });
  } else {
    const callback = callbacks.get(message.id); if (!callback) throw new Error('Unknown response ID'); callbacks.delete(message.id);
    if (message.type === 'error') callback.reject(new Error(message.message));
    else callback.resolve({ status: message.status, headers: message.headers, body: Buffer.from(message.bytes, 'base64') });
  }
});
await verifyNamespace();
send({ type: 'ready', isolated: true, protocol: 2 });
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk: string) => { try { input.push(chunk); } catch (error) { send({ type: 'error', message: String(error).slice(0, 4000) }); process.exit(1); } });
process.stdin.on('end', () => { for (const callback of callbacks.values()) callback.reject(new Error('Broker disconnected')); });
setTimeout(() => { send({ type: 'error', message: 'Worker deadline exceeded' }); process.exit(1); }, 45000).unref();
