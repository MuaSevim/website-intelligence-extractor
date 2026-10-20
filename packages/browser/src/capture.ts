import { chromium } from 'playwright';
import { ExecutionPlan, type FindingRecord, type Report } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
import { inspect } from '../../extractors/src/inspect.js';
import { inspectDetails } from '../../extractors/src/details.js';
import { inspectCss } from '../../extractors/src/css.js';
import { FixtureTransport } from './transport.js';
import { Registry } from './registry.js';

export async function captureFixture(origin: string, directory: string, signal?: AbortSignal) {
  const plan = ExecutionPlan.parse({ url: origin, policy: 'owned-fixture', budgets: {} });
  const controller = new AbortController();
  const report: Report = { status: 'success', entries: [], requests: [], counts: { resources: 0, findings: 0 }, unsupported: ['public-network capture', 'non-PNG raster export', 'complex SVG/use reconstruction', 'data/blob srcset', 'hidden text', 'shadow DOM', 'palette role inference', 'viewer', 'crawl'] };
  const registry = new Registry(directory, new FixtureTransport(origin, plan.budgets, controller.signal), report);
  let findings: FindingRecord[] = [];
  const pending = new Set<Promise<void>>();
  const browser = await chromium.launch({ headless: true, chromiumSandbox: true, timeout: plan.budgets.timeMs });
  const stop = () => { controller.abort(); void browser.close().catch(() => {}); };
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
          const response = await registry.fetch(route.request().url(), route.request().method());
          await route.fulfill({ status: response.status, headers: response.headers, body: response.body });
        } catch (error) {
          if (report.requests.length < plan.budgets.maxRequests) report.requests.push({ url: redactUrl(route.request().url()), method: route.request().method(), bytes: 0, outcome: 'blocked' });
          registry.warn('REQUEST_BLOCKED', error instanceof Error ? error.message : 'Request failed');
          await route.abort().catch(() => {});
        }
      })();
      pending.add(task); void task.finally(() => pending.delete(task)); return task;
    });
    await page.goto(origin, { waitUntil: 'load', timeout: plan.budgets.timeMs });
    // A bounded quiet window catches hydration without waiting on networkidle indefinitely.
    await page.evaluate(() => new Promise<void>(resolve => {
      let quiet: ReturnType<typeof setTimeout>;
      const done = () => { observer.disconnect(); clearTimeout(quiet); clearTimeout(deadline); resolve(); };
      const observer = new MutationObserver(() => { clearTimeout(quiet); quiet = setTimeout(done, 250); });
      const deadline = setTimeout(done, 1500); quiet = setTimeout(done, 250);
      observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true });
    }));
    for (let distance = 0; distance < plan.budgets.maxScroll; distance += 600) { await page.evaluate(() => scrollBy(0, 600)); await page.waitForTimeout(100); }
    await page.evaluate(() => scrollTo(0, 0));
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1000))]).then(() => undefined));
    await Promise.allSettled([...pending]);
    const snapshot = await inspect(page, plan.budgets.maxNodes); findings = snapshot.findings;
    const details = await inspectDetails(page, plan.budgets.maxNodes); findings.push(...details.findings);
    if (snapshot.undecodedImages) registry.warn('IMAGE_DECODE_FAILED', `${snapshot.undecodedImages} DOM images were not decoded`);
    if (snapshot.truncated || details.truncated) registry.warn('DOM_LIMIT', 'DOM/reference budget or unsupported srcset reached');
    if (details.invalidJsonLd) registry.warn('JSON_LD_INVALID', 'Malformed or oversized JSON-LD skipped');
    if (details.fontFailures.length) registry.warn('FONT_NOT_LOADED', `Declared fonts not loaded: ${details.fontFailures.join(', ')}`);
    const pageUrl = redactUrl(page.url());
    for (const reference of details.references) findings.push({ id: '', kind: 'image', url: redactUrl(reference.url), alt: '', role: reference.role, usages: [{ pageUrl, selector: reference.selector, discovery: reference.role === 'pseudo' || reference.role === 'background' ? 'computed-style' : 'dom' }] });
    const downloads = [...details.references.map(r => r.url)];
    for (const [url, text] of registry.stylesheets) {
      try {
        for (const reference of inspectCss(text, url)) {
          downloads.push(reference.url);
          if (reference.kind === 'font') findings.push({ id: '', kind: 'font', url: redactUrl(reference.url), family: reference.family ?? '', weight: reference.weight ?? '', style: reference.style ?? '', usages: [{ pageUrl, discovery: 'network' }] });
          else findings.push({ id: '', kind: 'image', url: redactUrl(reference.url), alt: '', role: 'background', usages: [{ pageUrl, discovery: 'network' }] });
        }
      } catch { registry.warn('CSS_PARSE_FAILED', `Stylesheet could not be fully parsed: ${redactUrl(url)}`); }
    }
    for (const url of [...new Set(downloads)].slice(0, plan.budgets.maxRequests)) {
      signal?.throwIfAborted(); controller.signal.throwIfAborted();
      try { const response = await registry.fetch(url); if (response.status >= 300 && response.status < 400) registry.warn('ASSET_REDIRECT', `Supplemental redirect skipped: ${redactUrl(url)}`); }
      catch (error) { registry.warn('ASSET_SKIPPED', error instanceof Error ? error.message : 'Asset request failed'); }
    }
    for (const svg of details.svgs) {
      try { const resource = await registry.store(pageUrl, Buffer.from(svg), 'image/svg+xml'); if (resource) findings.push({ id: '', kind: 'svg', resourceId: resource.id, usages: [{ pageUrl, discovery: 'dom' }] }); }
      catch { registry.warn('SVG_SKIPPED', 'Inline SVG rejected by passive-subset sanitizer'); }
    }
    for (const finding of findings) if (finding.kind === 'image' || finding.kind === 'font') {
      const resource = registry.resources.find(r => r.url === finding.url);
      if (resource) finding.resourceId = resource.id; else registry.warn('ASSET_NOT_STORED', `Asset unavailable or unsupported: ${finding.url}`);
    }
    findings.forEach((finding, i) => { finding.id = `finding_${i}`; });
  } catch (error) {
    report.entries.push({ phase: 'capture', code: 'CAPTURE_FAILED', severity: 'error', message: signal?.aborted ? 'Capture cancelled' : error instanceof Error ? error.message : 'Capture failed' });
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', stop); await browser.close(); await Promise.allSettled([...pending]);
  }
  report.status = report.entries.some(e => e.severity === 'error') ? 'failed' : report.entries.length ? 'partial' : 'success';
  report.counts = { resources: registry.resources.length, findings: findings.length };
  return { resources: registry.resources, findings, report };
}
