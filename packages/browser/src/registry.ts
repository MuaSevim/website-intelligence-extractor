import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ResourceRecord, Report } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
import { sanitizeSvg } from '../../extractors/src/svg.js';
import { FixtureTransport } from './transport.js';

export class Registry {
  resources: ResourceRecord[] = [];
  stylesheets = new Map<string, string>();
  private files = new Map<string, Promise<void>>();
  private responses = new Map<string, Promise<{ status: number; headers: Record<string, string>; body: Buffer }>>();
  constructor(readonly directory: string, readonly transport: FixtureTransport, readonly report: Report) {}
  fetch(url: string, method = 'GET') {
    const key = `${method} ${url}`; const existing = this.responses.get(key); if (existing) return existing;
    const response = this.transport.fetch(url, method).then(async response => {
      this.report.requests.push({ url: redactUrl(url), method, status: response.status, bytes: response.body.length, outcome: 'received' });
      if (response.status >= 400) this.warn('HTTP_ERROR', `HTTP ${response.status}: ${redactUrl(url)}`);
      if (response.status === 200) {
        if (response.headers['content-type']?.startsWith('text/css')) this.stylesheets.set(url, response.body.toString());
        await this.store(url, response.body, response.headers['content-type'] ?? '');
      }
      return response;
    });
    // Cache bounded successful/failed observations, never credentials or response headers in exports.
    if (this.responses.size < this.transport.budgets.maxRequests) this.responses.set(key, response);
    return response;
  }
  warn(code: string, message: string) { if (this.report.entries.length < 200) this.report.entries.push({ phase: 'capture', code, severity: 'warning', message }); }
  async store(url: string, original: Buffer, mime: string): Promise<ResourceRecord | undefined> {
    let bytes = original; let extension = ''; let folder = 'images'; let representation: ResourceRecord['representation'] = 'original';
    if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) { extension = 'png'; mime = 'image/png'; }
    else if (/image\/svg\+xml/.test(mime)) {
      const sanitized = sanitizeSvg(bytes.toString()); bytes = sanitized.bytes; representation = 'sanitized'; extension = 'svg'; mime = 'image/svg+xml';
      if (sanitized.changed) this.warn('SVG_SANITIZED', `Removed unsupported or active SVG content: ${redactUrl(url)}`);
    } else if (bytes.length >= 12 && (bytes.readUInt32BE(0) === 0x00010000 || ['OTTO', 'wOFF', 'wOF2'].includes(bytes.toString('ascii', 0, 4)))) {
      extension = bytes.readUInt32BE(0) === 0x00010000 ? 'ttf' : ({ OTTO: 'otf', wOFF: 'woff', wOF2: 'woff2' } as Record<string, string>)[bytes.toString('ascii', 0, 4)]!;
      mime = `font/${extension}`; folder = 'fonts';
    } else return;
    const sha256 = createHash('sha256').update(bytes).digest('hex'); const localPath = `media/${folder}/asset-${sha256}.${extension}`;
    let written = this.files.get(localPath);
    if (!written) { written = (async () => { await mkdir(dirname(join(this.directory, localPath)), { recursive: true }); await writeFile(join(this.directory, localPath), bytes, { flag: 'wx' }); })(); this.files.set(localPath, written); }
    await written;
    const resource: ResourceRecord = { id: `resource_${this.resources.length}`, url: redactUrl(url), mimeType: mime, bytes: bytes.length, sha256, localPath, representation, ...(representation === 'sanitized' ? { sourceSha256: createHash('sha256').update(original).digest('hex') } : {}) };
    this.resources.push(resource); return resource;
  }
}
