import { lookup } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import type { Plan } from '../../core/src/schemas.js';
import { isPublicAddress, parseTarget, PolicyError } from '../../core/src/policy.js';

export interface ResponseData { status: number; headers: Record<string, string>; body: Buffer }
export interface Transport { budgets: Plan['budgets']; fetch(url: string, method: string): Promise<ResponseData> }
export type Resolver = (hostname: string) => Promise<Array<{ address: string; family: number }>>;

export async function resolvePublic(input: string, resolver: Resolver = host => lookup(host, { all: true, verbatim: true })) {
  const url = parseTarget(input);
  if (url.port && url.port !== (url.protocol === 'https:' ? '443' : '80')) throw new PolicyError('Only standard HTTP(S) ports are permitted');
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = await resolver(hostname);
  if (!addresses.length || addresses.some(address => !isPublicAddress(address.address))) throw new PolicyError('Destination resolves to a non-public address');
  return { url, address: addresses[0]! };
}

/** All sockets are pinned to a validated address; no second DNS lookup or redirect following. */
export class PublicTransport implements Transport {
  private requests = 0;
  private bytes = 0;
  private active = 0;
  private waiters: (() => void)[] = [];
  private shutdown = new AbortController();
  constructor(readonly budgets: Plan['budgets'], readonly signal?: AbortSignal, private resolver?: Resolver) {}
  async fetch(input: string, method: string): Promise<ResponseData> {
    if (this.shutdown.signal.aborted) throw new PolicyError('Capture stopped after target protection/rate limit');
    if (!['GET', 'HEAD'].includes(method)) throw new PolicyError('Unsafe request method blocked');
    if (++this.requests > this.budgets.maxRequests) throw new PolicyError('Request budget exceeded');
    // Concurrency is bounded by queueing, not rejection: real pages issue many parallel requests.
    if (this.active >= 4) {
      await new Promise<void>((resolve, reject) => {
        const wake = () => resolve();
        this.waiters.push(wake);
        const abort = () => { const i = this.waiters.indexOf(wake); if (i >= 0) this.waiters.splice(i, 1); reject(new PolicyError('Capture stopped while request was queued')); };
        for (const s of [this.shutdown.signal, this.signal]) { if (s?.aborted) { abort(); return; } s?.addEventListener('abort', abort, { once: true }); }
      });
      if (this.shutdown.signal.aborted) { this.release(); throw new PolicyError('Capture stopped after target protection/rate limit'); }
    } else this.active++;
    try {
      const timeout = AbortSignal.timeout(Math.min(5000, this.budgets.timeMs));
      const signal = AbortSignal.any([timeout, this.shutdown.signal, ...(this.signal ? [this.signal] : [])]);
      const { url, address } = await Promise.race([
        resolvePublic(input, this.resolver),
        new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new Error('Request deadline exceeded')), { once: true }))
      ]);
      signal.throwIfAborted();
      return await new Promise((resolve, reject) => {
        const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
        const req = request(url, {
          method, signal, agent: false, family: address.family,
          lookup: (_host, options, callback) => {
            if (options.all) callback(null, [address]); else callback(null, address.address, address.family);
          },
          headers: { 'user-agent': 'WebsiteIntelligenceExtractor/0.3 (+https://github.com/MuaSevim/website-intelligence-extractor)', 'accept-encoding': 'identity' }
        }, res => {
          const coding = res.headers['content-encoding'];
          const decoded = coding === 'gzip' ? res.pipe(createGunzip()) : coding === 'br' ? res.pipe(createBrotliDecompress()) : coding === 'deflate' ? res.pipe(createInflate()) : res;
          const fail = (message: string) => { reject(new Error(message)); decoded.destroy(); res.destroy(); req.destroy(); };
          if (coding && !['identity', 'gzip', 'br', 'deflate'].includes(coding)) { fail('Unsupported response encoding'); return; }
          if ([401, 403, 429].includes(res.statusCode ?? 0)) { this.shutdown.abort(); fail(`Target protection/rate-limit response: ${res.statusCode}`); return; }
          let wireBytes = 0; let size = 0; const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => { wireBytes += chunk.length; if (wireBytes > this.budgets.maxResponseBytes) { this.bytes -= size; size = 0; fail('Response wire-byte budget exceeded'); } });
          res.on('error', reject); res.on('aborted', () => reject(new Error('Response aborted')));
          decoded.on('error', reject);
          decoded.on('data', (chunk: Buffer) => {
            size += chunk.length; this.bytes += chunk.length;
            if (size > this.budgets.maxResponseBytes) { this.bytes -= size; size = 0; fail('Decoded response byte budget exceeded'); return; } // rejected files are not charged to the aggregate budget
            if (this.bytes > this.budgets.maxTotalBytes) { fail('Aggregate download budget exceeded'); return; }
            chunks.push(chunk);
          });
          decoded.on('end', () => {
            const headers: Record<string, string> = {};
            for (const key of ['content-type', 'location', 'access-control-allow-origin', 'content-security-policy']) {
              const value = res.headers[key]; if (typeof value === 'string') headers[key] = value;
            }
            resolve({ status: res.statusCode ?? 502, headers, body: Buffer.concat(chunks) });
          });
        });
        req.on('error', reject); req.end();
      });
    } finally { this.release(); }
  }
  private release() { const next = this.waiters.shift(); if (next) next(); else this.active--; }
}
