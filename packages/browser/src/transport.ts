import { request } from 'node:http';
import type { Plan } from '../../core/src/schemas.js';
import { fixtureRequestAllowed, PolicyError } from '../../core/src/policy.js';
export class FixtureTransport {
  bytes = 0;
  requests = 0;
  active = 0;
  constructor(readonly origin: string, readonly budgets: Plan['budgets'], readonly signal?: AbortSignal) {}
  async fetch(url: string, method: string): Promise<{ status: number; headers: Record<string, string>; body: Buffer }> {
    if (!fixtureRequestAllowed(url, this.origin, method)) throw new PolicyError('Request outside owned fixture policy');
    if (++this.requests > this.budgets.maxRequests || this.active >= 4) throw new Error('Request/concurrency budget exceeded');
    this.active++;
    try {
      return await new Promise((resolve, reject) => {
        const deadline = setTimeout(() => { reject(new Error('Response deadline exceeded')); req.destroy(); }, Math.min(5000, this.budgets.timeMs));
        const req = request(url, { method, signal: this.signal, headers: { 'user-agent': 'WebsiteIntelligenceExtractor/0.2 (owned-fixture)' }, timeout: Math.min(5000, this.budgets.timeMs) }, res => {
          const chunks: Buffer[] = []; let size = 0;
          res.on('data', (chunk: Buffer) => {
            size += chunk.length; this.bytes += chunk.length;
            if (size > this.budgets.maxResponseBytes || this.bytes > this.budgets.maxTotalBytes) { reject(new Error('Response byte budget exceeded')); res.destroy(); req.destroy(); return; }
            chunks.push(chunk);
          });
          res.on('error', reject);
          res.on('aborted', () => reject(new Error('Response aborted')));
          res.on('end', () => {
            const headers: Record<string, string> = {};
            for (const key of ['content-type', 'location']) { const value = res.headers[key]; if (typeof value === 'string') headers[key] = value; }
            resolve({ status: res.statusCode ?? 502, headers, body: Buffer.concat(chunks) });
          });
        });
        req.on('close', () => clearTimeout(deadline));
        req.on('timeout', () => req.destroy(new Error('Response timeout')));
        req.on('error', reject); req.end();
      });
    } finally { this.active--; }
  }
}
