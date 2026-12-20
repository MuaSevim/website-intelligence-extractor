import { storeInlineImages } from './inline.js';
import { chromium } from 'playwright';
import { Budgets, deriveStatus, ExecutionPlan, type FindingRecord, type Report } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
import { inspect } from '../../extractors/src/inspect.js';
import { inspectDetails } from '../../extractors/src/details.js';
import { inspectCss, inspectTokens } from '../../extractors/src/css.js';
import { externalSvgReferences } from '../../extractors/src/svg.js';
import { FixtureTransport } from './transport.js';
import { Registry } from './registry.js';
import type { Transport } from './network.js';

export async function captureFixture(origin: string, directory: string, signal?: AbortSignal) {
  return capturePage(origin, directory, { signal });
}
export interface CaptureOptions {
  signal?: AbortSignal;
  transport?: Transport;
  viewport?: 'desktop' | 'mobile';
  colorScheme?: 'light' | 'dark';
  policy?: 'public' | 'owned-fixture';
  screenshot?: boolean;
  /** Overrides individual budgets (tests, tuning). Values are still validated and bounded by the schema. */
  budgets?: Partial<Record<keyof typeof Budgets.shape, number>>;
}
/** Public callers must invoke this only inside the network-none worker. */
export async function capturePage(origin: string, directory: string, options: CaptureOptions = {}) {
  const signal = options.signal;
  const plan = ExecutionPlan.parse({ url: origin, policy: options.policy ?? 'owned-fixture', budgets: options.budgets ?? {} });
  const controller = new AbortController();
  const report: Report = { status: 'success', entries: [], requests: [], counts: { resources: 0, findings: 0 }, unsupported: ['arbitrary cross-file SVG dependency graphs', 'data/blob srcset', 'closed Shadow DOM', 'perceptual image clustering', 'palette role inference'] };
  const registry = new Registry(directory, options.transport ?? new FixtureTransport(origin, plan.budgets, controller.signal), report);
  let findings: FindingRecord[] = [];
  const pending = new Set<Promise<void>>();
  const browser = await chromium.launch({ headless: true, chromiumSandbox: true, timeout: plan.budgets.timeMs });
  const stop = () => { controller.abort(); void browser.close().catch(() => {}); };
  const timer = setTimeout(stop, plan.budgets.timeMs); signal?.addEventListener('abort', stop, { once: true });
  try {
    signal?.throwIfAborted();
    const context = await browser.newContext({ acceptDownloads: false, serviceWorkers: 'block', permissions: [], colorScheme: options.colorScheme ?? 'light', viewport: options.viewport === 'mobile' ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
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
          registry.warn('REQUEST_BLOCKED', `${route.request().method()} ${redactUrl(route.request().url())} — ${error instanceof Error ? error.message : 'request failed'}`);
          await route.abort().catch(() => {});
        }
      })();
      pending.add(task); void task.finally(() => pending.delete(task)); return task;
    });
    await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: plan.budgets.timeMs });
    // Heavy pages can take longer than the budget to fire `load` (many images behind the broker's request queue). Wait a bounded
    // share of the budget, then continue with what rendered and say so, instead of discarding the whole capture.
    await page.waitForLoadState('load', { timeout: Math.floor(plan.budgets.timeMs * 0.5) }).catch(() => registry.warn('PAGE_LOAD_SLOW', 'The page had not finished loading when the wait limit was reached; the capture continued with what had rendered'));
    const protection = await page.evaluate(() => {
      const sample = (document.title + ' ' + (document.body?.innerText ?? '').slice(0, 2000)).toLowerCase();
      return /verify (?:that )?you are human|checking your browser|access denied|complete the captcha/.test(sample);
    });
    if (protection) throw new Error('Target protection/challenge detected; capture stopped');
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
      try { for (const token of inspectTokens(text)) findings.push({ id: '', kind: 'design-token', ...token, source: redactUrl(url), usages: [{ pageUrl, discovery: 'network' }] }); } catch { /* token extraction is best-effort; CSS_PARSE_FAILED above already reports unreadable stylesheets */ }
    }
    for (const url of [...new Set(downloads)].filter(u => !u.toLowerCase().startsWith('data:')).slice(0, plan.budgets.maxRequests)) {
      signal?.throwIfAborted(); controller.signal.throwIfAborted();
      try { const response = await registry.fetch(url); if (response.status >= 300 && response.status < 400) registry.warn('ASSET_REDIRECT', `Supplemental redirect skipped: ${redactUrl(url)}`); }
      catch (error) { registry.warn('ASSET_SKIPPED', `${redactUrl(url)} — ${error instanceof Error ? error.message : 'asset request failed'}`); }
    }
    for (const svg of details.svgs) {
      try {
        const external = new Map<string, string>();
        for (const source of externalSvgReferences(svg.markup).slice(0, 8)) {
          const response = await registry.fetch(new URL(source, page.url()).href);
          if (response.status === 200) external.set(source, response.body.toString());
        }
        const resource = await registry.store(pageUrl, Buffer.from(svg.markup), 'image/svg+xml', external);
        if (resource) findings.push({ id: '', kind: 'svg', resourceId: resource.id, ...(svg.hints.length >= 2 ? { roleHints: [{ role: 'logo-candidate', confidence: Math.min(0.9, 0.35 + svg.hints.length * 0.18), evidence: svg.hints }] } : {}), usages: [{ pageUrl, discovery: 'dom' }] });
      }
      catch { registry.warn('SVG_SKIPPED', 'Inline SVG rejected by passive-subset sanitizer'); }
    }
    findings = await storeInlineImages(findings, registry, plan.budgets.maxResponseBytes);
    for (const finding of findings) if ((finding.kind === 'image' || finding.kind === 'font') && !finding.url.startsWith('data:')) {
      const resource = registry.resources.find(r => r.url === finding.url);
      if (resource) finding.resourceId = resource.id; else registry.warn('ASSET_NOT_STORED', `Asset unavailable or unsupported: ${finding.url}`);
    }
    findings.forEach((finding, i) => {
      finding.id = `finding_${i}`;
      for (const usage of finding.usages) { usage.viewport = options.viewport ?? 'desktop'; usage.colorScheme = options.colorScheme ?? 'light'; }
      if (finding.kind === 'image' && finding.role === 'responsive') finding.family = `${pageUrl}#${finding.usages[0]?.selector ?? 'responsive'}`;
    });
    if (options.screenshot) {
      const bytes = await page.screenshot({ type: 'png', fullPage: false, animations: 'disabled', timeout: 5000 });
      if (bytes.length > plan.budgets.maxResponseBytes) registry.warn('SCREENSHOT_LIMIT', 'Viewport screenshot exceeded the per-file budget');
      else { const resource = await registry.store(pageUrl, bytes, 'image/png'); if (resource) { resource.purpose = 'screenshot'; resource.representation = 'rendered'; } }
    }
  } catch (error) {
    report.entries.push({ phase: 'capture', code: 'CAPTURE_FAILED', severity: 'error', message: signal?.aborted ? 'Capture cancelled' : error instanceof Error ? error.message : 'Capture failed' });
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', stop); await browser.close(); await Promise.allSettled([...pending]);
  }
  report.status = deriveStatus(report.entries);
  report.counts = { resources: registry.resources.length, findings: findings.length };
  return { resources: registry.resources, findings, report };
}
