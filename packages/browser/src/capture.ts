import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ExecutionPlan, type FindingRecord, type Report, type ResourceRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
import { inspect } from '../../extractors/src/inspect.js';
import { FixtureTransport } from './transport.js';

export async function captureFixture(origin: string, directory: string, signal?: AbortSignal) {
  const plan = ExecutionPlan.parse({ url: origin, policy: 'owned-fixture', budgets: {} });
  const transport = new FixtureTransport(origin, plan.budgets);
  const resources: ResourceRecord[] = []; let findings: FindingRecord[] = [];
  const report: Report = { status: 'success', entries: [], requests: [], counts: { resources: 0, findings: 0 }, unsupported: ['public-network capture', 'non-PNG asset export', 'SVG export/sanitization', 'font extraction', 'srcset variants', 'hidden text', 'scrolling', 'shadow DOM', 'palette/typography', 'viewer', 'crawl'] };
  const pending = new Set<Promise<void>>(); const hashes = new Set<string>();
  const browser = await chromium.launch({ headless: true, chromiumSandbox: true, timeout: plan.budgets.timeMs });
  const stop = () => { void browser.close().catch(() => {}); };
  const timer = setTimeout(stop, plan.budgets.timeMs); signal?.addEventListener('abort', stop, { once: true });
  try {
    signal?.throwIfAborted();
    const context = await browser.newContext({ acceptDownloads: false, serviceWorkers: 'block', permissions: [], viewport: { width: 1280, height: 800 } });
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    context.on('page', popup => { if (popup !== page) void popup.close(); });
    await context.route('**/*', route => {
      const task = (async () => {
        try {
          if (route.request().frame() !== page.mainFrame()) throw new Error('Additional frames/popups are blocked');
          const response = await transport.fetch(route.request().url(), route.request().method());
          const url = redactUrl(route.request().url());
          report.requests.push({ url, method: route.request().method(), status: response.status, bytes: response.body.length, outcome: 'received' });
          if (response.status >= 400) report.entries.push({ phase: 'capture', code: 'HTTP_ERROR', severity: 'warning', message: `HTTP ${response.status}: ${url}` });
          // Only signature-verified PNG bytes are exported in this first slice. No active HTML/SVG/JS exports.
          if (response.status === 200 && response.body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
            const sha256 = createHash('sha256').update(response.body).digest('hex'); const localPath = `media/images/image-${sha256}.png`;
            if (!hashes.has(sha256)) { hashes.add(sha256); await writeFile(join(directory, localPath), response.body, { flag: 'wx' }); }
            resources.push({ id: `resource_${resources.length}`, url, mimeType: 'image/png', bytes: response.body.length, sha256, localPath });
          }
          await route.fulfill({ status: response.status, headers: response.headers, body: response.body });
        } catch (error) {
          if (report.requests.length < plan.budgets.maxRequests) report.requests.push({ url: redactUrl(route.request().url()), method: route.request().method(), bytes: 0, outcome: 'blocked' });
          report.entries.push({ phase: 'capture', code: 'REQUEST_BLOCKED', severity: 'warning', message: error instanceof Error ? error.message : 'Request failed' });
          await route.abort().catch(() => {});
        }
      })();
      pending.add(task); void task.finally(() => pending.delete(task)); return task;
    });
    await page.goto(origin, { waitUntil: 'load', timeout: plan.budgets.timeMs });
    const snapshot = await inspect(page, plan.budgets.maxNodes); findings = snapshot.findings;
    if (snapshot.undecodedImages) report.entries.push({ phase: 'inspect', code: 'IMAGE_DECODE_FAILED', severity: 'warning', message: `${snapshot.undecodedImages} DOM images were not decoded` });
    if (snapshot.truncated) report.entries.push({ phase: 'inspect', code: 'DOM_LIMIT', severity: 'warning', message: 'DOM traversal budget reached' });
    for (const finding of findings) if (finding.kind === 'image') { const resource = resources.find(r => r.url === finding.url); if (resource) finding.resourceId = resource.id; else report.entries.push({ phase: 'inspect', code: 'IMAGE_NOT_STORED', severity: 'warning', message: `Image unavailable or unsupported: ${finding.url}` }); }
  } catch (error) {
    report.entries.push({ phase: 'capture', code: 'CAPTURE_FAILED', severity: 'error', message: signal?.aborted ? 'Capture cancelled' : error instanceof Error ? error.message : 'Capture failed' });
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', stop); await browser.close(); await Promise.allSettled([...pending]);
  }
  report.status = report.entries.some(e => e.severity === 'error') ? 'failed' : report.entries.length ? 'partial' : 'success';
  report.counts = { resources: resources.length, findings: findings.length };
  return { resources, findings, report };
}
