import { createRequire } from 'node:module';
import { DOMParser } from '@xmldom/xmldom';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { INFORMATIONAL_CODES, type FindingRecord, type ResourceRecord, type Report, type PageRecord } from './schemas.js';
import { parseTarget, safePath } from './policy.js';
import type { Transport } from '../../browser/src/network.js';

// robots-parser is CommonJS; its bundled default-export declaration is incompatible with NodeNext interop.
const robotsParser = createRequire(import.meta.url)('robots-parser') as (url: string, text: string) => {
  isAllowed(url: string, agent: string): boolean | undefined;
  getCrawlDelay(agent: string): number | undefined;
  getSitemaps(): string[];
};

export interface PageCapture { resources: ResourceRecord[]; findings: FindingRecord[]; report: Report }
export function crawlCandidate(input: string, origin: string): string | undefined {
  try {
    const url = parseTarget(input); url.hash = '';
    if (url.origin !== origin || url.search || /(?:logout|signout|delete|remove|checkout|unsubscribe|admin)(?:\/|\.|$)/i.test(url.pathname)) return;
    const extension = url.pathname.split('/').at(-1)?.split('.');
    if (extension && extension.length > 1 && !/^(html?|php|aspx)$/i.test(extension.at(-1)!)) return;
    return url.href;
  } catch { return; }
}
export function sitemapUrls(text: string, origin: string): string[] {
  if (text.length > 500000 || /<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('Sitemap size/DTD policy');
  const doc = new DOMParser({ onError: () => { throw new Error('Malformed sitemap'); } }).parseFromString(text, 'application/xml');
  if (doc.documentElement?.localName !== 'urlset') throw new Error('Only bounded URL-set sitemaps are supported');
  return Array.from(doc.getElementsByTagName('loc')).slice(0, 100).map(el => crawlCandidate(el.textContent?.trim() ?? '', origin)).filter((url): url is string => !!url);
}

/** Shared transport provides cumulative request/byte budgets across every page and policy fetch. */
export async function crawlSite(start: string, directory: string, transport: Transport, capture: (url: string, staging: string, transport: Transport, signal: AbortSignal) => Promise<PageCapture>, maxPages: number, externalSignal?: AbortSignal) {
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 5) throw new Error('Crawl max-pages must be 1–5');
  const origin = parseTarget(start).origin;
  const initial = crawlCandidate(start, origin); if (!initial) throw new Error('Crawl start must be a same-origin page URL without query/action paths');
  const timeout = AbortSignal.timeout(90000); const signal = externalSignal ? AbortSignal.any([externalSignal, timeout]) : timeout;
  const robotsUrl = `${origin}/robots.txt`; const response = await transport.fetch(robotsUrl, 'GET');
  if (response.status !== 200 && response.status !== 404) throw new Error(`Robots policy unavailable (${response.status}); crawl stopped`);
  if (response.body.length > 500000) throw new Error('Robots size budget exceeded');
  const robots = robotsParser(robotsUrl, response.status === 404 ? '' : response.body.toString());
  const userAgent = 'WebsiteIntelligenceExtractor';
  const allowed = (url: string) => robots.isAllowed(url, userAgent) !== false;
  if (!allowed(initial)) throw new Error('Start URL disallowed by robots.txt');
  const interval = Math.max(1000, (robots.getCrawlDelay(userAgent) ?? 0) * 1000);
  if (!Number.isFinite(interval) || interval > 60000) throw new Error('Robots crawl-delay cannot fit the capture budget');
  let lastRequest = Date.now();
  // Serial, rate-limited same-origin requests; no CDN or foreign-page traversal in crawl mode.
  let chain = Promise.resolve();
  const scoped: Transport = { budgets: transport.budgets, fetch: (url, method) => {
    const target = parseTarget(url);
    if (target.origin !== origin || !allowed(target.href)) return Promise.reject(new Error('Crawl scope/robots denied request'));
    const task = chain.then(async () => {
      signal.throwIfAborted(); await delay(Math.max(0, interval - (Date.now() - lastRequest)), undefined, { signal });
      lastRequest = Date.now(); return transport.fetch(target.href, method);
    });
    chain = task.then(() => {}, () => {}); return task;
  } };
  const queue = [initial]; const queued = new Set(queue);
  const result: PageCapture & { pages: PageRecord[] } = { resources: [], findings: [], report: { status: 'success', entries: [], requests: [], unsupported: ['nested sitemap indexes', 'cross-origin crawl assets', 'query/action URL discovery'], counts: { resources: 0, findings: 0 } }, pages: [] };
  const warn = (code: string, message: string) => result.report.entries.push({ phase: 'capture', code, message, severity: 'warning' });
  for (const raw of robots.getSitemaps().slice(0, 2)) {
    const sitemap = new URL(raw, origin);
    if (sitemap.origin !== origin) { warn('SITEMAP_SCOPE', 'Cross-origin sitemap skipped'); continue; }
    try {
      const res = await scoped.fetch(sitemap.href, 'GET'); if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
      for (const url of sitemapUrls(res.body.toString(), origin)) if (!queued.has(url) && allowed(url)) { queue.push(url); queued.add(url); }
    } catch { warn('SITEMAP_SKIPPED', 'Sitemap unavailable, out of scope or unsupported'); }
  }
  const canonical = new Map<string, string>(); const copy = new Map<string, FindingRecord>();
  const staging = join(directory, '.staging'); await mkdir(staging);
  try {
    while (queue.length && result.pages.length < maxPages) {
      signal.throwIfAborted(); const url = queue.shift()!; if (!allowed(url)) continue;
      const pageIndex = result.pages.length; const work = join(staging, `page-${pageIndex}`); await mkdir(work);
      const page = await capture(url, work, scoped, signal);
      result.pages.push({ url, status: page.report.status, resources: page.resources.length, findings: page.findings.length });
      result.report.entries.push(...page.report.entries); result.report.requests.push(...page.report.requests);
      result.report.unsupported.push(...page.report.unsupported);
      const ids = new Map<string, string>();
      for (const resource of page.resources) {
        safePath(resource.localPath);
        const bytes = await readFile(join(work, resource.localPath));
        if (createHash('sha256').update(bytes).digest('hex') !== resource.sha256 || bytes.length !== resource.bytes) throw new Error('Crawl resource integrity failure');
        let path = canonical.get(resource.sha256);
        if (!path) { path = resource.localPath; canonical.set(resource.sha256, path); await mkdir(dirname(join(directory, path)), { recursive: true }); await writeFile(join(directory, path), bytes, { flag: 'wx' }); }
        const id = `resource_${result.resources.length}`; ids.set(resource.id, id); result.resources.push({ ...resource, id, localPath: path });
      }
      for (const finding of page.findings) {
        if ('resourceId' in finding && finding.resourceId) { const id = ids.get(finding.resourceId); if (!id) throw new Error('Missing crawl resource reference'); finding.resourceId = id; }
        if (finding.kind === 'link') { const next = crawlCandidate(finding.url, origin); if (next && !queued.has(next) && queued.size < 100 && allowed(next)) { queued.add(next); queue.push(next); } }
        if (finding.kind === 'copy') {
          const key = JSON.stringify([finding.tag, finding.text, finding.region, finding.hidden, finding.consentCandidate]);
          const existing = copy.get(key); if (existing) { existing.usages.push(...finding.usages); continue; } copy.set(key, finding);
        }
        finding.id = `finding_${result.findings.length}`; result.findings.push(finding);
      }
      if (page.report.status === 'failed') { warn('CRAWL_STOPPED', 'Stopped after a failed/protected page'); break; }
    }
    if (queue.length) warn('PAGE_LIMIT', 'Discovered pages remain outside the requested page budget');
  } finally { await rm(staging, { recursive: true, force: true }); }
  result.report.unsupported = [...new Set(result.report.unsupported)].filter(value => value !== 'crawl');
  result.report.counts = { resources: result.resources.length, findings: result.findings.length };
  result.report.status = result.pages.some(page => page.status === 'failed') ? 'failed' : result.report.entries.some(e => !INFORMATIONAL_CODES.has(e.code)) ? 'partial' : 'success';
  return result;
}
