import { it, expect } from 'vitest';
import { chromium } from 'playwright';
import { mkdtemp, mkdir, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createViewer } from '../packages/exporter/src/viewer.js';
import { buildProfile } from '../packages/exporter/src/profile.js';
import { buildTokenFiles } from '../packages/exporter/src/design.js';
import type { FindingRecord, ResourceRecord, Report } from '../packages/core/src/schemas.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');

it('control center renders hostile data inertly, shows assets, filters, and never touches the network', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wie-viewer-')); const browser = await chromium.launch({ chromiumSandbox: true });
  try {
    const injection = '</script><script>globalThis.targetExecuted=true</script><img src="https://forbidden.invalid/track">';
    await mkdir(join(directory, 'media/images'), { recursive: true });
    await writeFile(join(directory, 'media/images/pixel-aaaa.png'), PNG);
    const usage = [{ pageUrl: 'https://owned.invalid/', discovery: 'dom' as const }];
    await mkdir(join(directory, 'media/fonts'), { recursive: true });
    const otf = await readFile(new URL('../dist/fixtures/fixture.otf', import.meta.url)); await writeFile(join(directory, 'media/fonts/fixture-aaaa.otf'), otf);
    const resources: ResourceRecord[] = [{ id: 'resource_1', url: 'https://owned.invalid/f.otf', mimeType: 'font/otf', bytes: otf.length, sha256: 'b'.repeat(64), localPath: 'media/fonts/fixture-aaaa.otf', representation: 'original' }, { id: 'resource_0', url: 'https://owned.invalid/pixel.png', mimeType: 'image/png', bytes: PNG.length, sha256: 'a'.repeat(64), localPath: 'media/images/pixel-aaaa.png', representation: 'original' }];
    const findings: FindingRecord[] = [
      { id: 'f0', kind: 'copy', text: injection, tag: 'h1', headingLevel: 1, region: 'main', usages: usage },
      { id: 'f1', kind: 'copy', text: 'Plain visible sentence about rockets', tag: 'p', region: 'main', usages: usage },
      { id: 'f2', kind: 'copy', text: 'We use cookies', tag: 'p', consentCandidate: true, usages: usage },
      { id: 'f3', kind: 'style', color: 'rgb(10, 20, 30)', backgroundColor: 'red;background:url(https://forbidden.invalid/css)', fontFamily: 'Inter, sans-serif', fontSize: '16px', fontWeight: '400', lineHeight: '24px', usages: usage },
      { id: 'f4', kind: 'image', url: 'https://owned.invalid/pixel.png', alt: 'brand logo', role: 'image', resourceId: 'resource_0', width: 1, height: 1, roleHints: [{ role: 'logo-candidate', confidence: 0.7, evidence: ['alt text contains logo/brand', 'observed in header'] }], usages: usage },
      { id: 'f5', kind: 'link', url: 'javascript:globalThis.targetExecuted=true', text: 'evil', usages: usage },
      { id: 'f6', kind: 'link', url: 'mailto:hello@owned.invalid?subject=secret', text: 'mail', usages: usage },
      { id: 'f7', kind: 'link', url: 'https://www.linkedin.com/company/owned', text: 'LinkedIn', usages: usage },
      // Design data: hostile values in every field the design board turns into CSS must be rejected, never fetched.
      { id: 's1', kind: 'style', tag: 'h1', hasText: true, occurrences: 2, area: 50000, color: 'rgb(255, 90, 31)', backgroundColor: 'rgb(11, 16, 32)', backdrop: 'rgb(11, 16, 32)', fontFamily: 'OwnedFixture, serif', fontSize: '40px', fontWeight: '700', lineHeight: '44px', letterSpacing: '1px;background:url(https://forbidden.invalid/ls)', textTransform: 'none', borderRadius: '8px;background:url(https://forbidden.invalid/r)', boxShadow: '0 0 0 red;background:url(https://forbidden.invalid/s)', usages: usage },
      { id: 's2', kind: 'style', tag: 'div', hasText: false, occurrences: 3, area: 90000, color: '', backgroundColor: 'rgb(250, 250, 250)', fontFamily: '', fontSize: '', fontWeight: '', lineHeight: '', borderRadius: '12px', boxShadow: 'rgba(0, 0, 0, 0.2) 0px 4px 12px 0px', usages: usage },
      { id: 'd1', kind: 'design-token', name: '--brand', value: '#ff5a1f', tokenType: 'custom-property', scope: ':root', source: 'https://owned.invalid/a.css', usages: usage },
      { id: 'd2', kind: 'design-token', name: '--evil', value: 'url(https://forbidden.invalid/t)', tokenType: 'custom-property', scope: ':root', source: 'https://owned.invalid/a.css', usages: usage },
      { id: 'd3', kind: 'font', url: 'https://owned.invalid/f.otf', family: 'OwnedFixture', weight: '400', style: 'normal', resourceId: 'resource_1', usages: usage },
      { id: 'f8', kind: 'metadata', title: 'Owned <b>Title</b>', description: 'Desc', usages: usage }
    ];
    const report: Report = { status: 'partial', entries: [{ phase: 'capture', code: 'REQUEST_BLOCKED', severity: 'warning', message: 'GET https://owned.invalid/x.mp4 — skipped: file is larger than the per-file size limit (1 MB)' }], requests: [{ url: 'https://owned.invalid/x.mp4', method: 'GET', bytes: 0, outcome: 'blocked' }], unsupported: ['closed Shadow DOM'], counts: { resources: 1, findings: findings.length } };
    const profile = buildProfile({ url: 'https://owned.invalid/', capturedAt: '2026-01-01T00:00:00.000Z', resources, findings, report });
    await writeFile(join(directory, 'index.html'), createViewer({ resources, findings, report, tokens: buildTokenFiles(profile) }, profile));
    const page = await browser.newPage(); const requests: string[] = []; const problems: string[] = [];
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); }); page.on('pageerror', e => problems.push(e.message));
    await page.route('http://**/*', route => { requests.push(route.request().url()); return route.abort(); });
    await page.route('https://**/*', route => { requests.push(route.request().url()); return route.abort(); });
    const url = pathToFileURL(join(directory, 'index.html')).href;
    await page.goto(url);
    expect(await page.locator('h1').textContent()).toBe('Owned <b>Title</b>');
    expect(await page.locator('.status.partial').count()).toBe(1);
    // Content tab: hostile heading shown literally; consent candidates hidden until opted in; search filters.
    await page.goto(url + '#content');
    expect(await page.locator('.block').count()).toBe(2);
    expect(await page.locator('.block').first().textContent()).toContain(injection);
    await page.locator('input[type=checkbox]').nth(1).check(); expect(await page.locator('.block').count()).toBe(3);
    await page.locator('input[type=search]').fill('rockets'); expect(await page.locator('.block').count()).toBe(1);
    // Design board: valid colors rendered, hostile CSS values rejected, fonts load from the local export under the CSP.
    await page.goto(url + '#design');
    expect(await page.locator('.sw-card').count()).toBeGreaterThan(0);
    expect(await page.locator('.shape-box:not(.lift)').count()).toBe(1); // only the valid 12px radius
    expect(await page.locator('.shape-box.lift').count()).toBe(1); // only the valid shadow
    expect(await page.locator('.tok').count()).toBe(2); expect(await page.locator('main').textContent()).toContain('--brand');
    const logo = page.locator('.logo');
    expect(await logo.count()).toBe(1); expect(await logo.textContent()).toContain('alt text contains logo/brand');
    await page.waitForFunction(() => document.querySelector('.logo img')?.getAttribute('src') === 'media/images/pixel-aaaa.png');
    await page.waitForFunction(async () => { await document.fonts.ready; return [...document.fonts].some(f => f.status === 'loaded'); });
    expect(await page.locator('.spec-name').textContent()).toBe('OwnedFixture');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.tsamp')!).letterSpacing)).not.toContain('url');
    await page.locator('.sw-card').first().click();
    // The clipboard call is asynchronous and may be denied in headless CI; either way the user must get honest feedback.
    await page.waitForFunction(() => { const t = document.getElementById('toast'); return !!t && !t.hidden && /copied|not available/.test(t.textContent ?? ''); });
    await page.goto(url + '#brand'); expect(await page.locator('.sec').count()).toBeGreaterThan(5); // legacy link still lands on the design board
    // Media tab: image loads from the local export under the CSP and the detail panel opens.
    await page.goto(url + '#media');
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete));
    expect(await page.evaluate(() => [...document.querySelectorAll('img')].every(i => i.naturalWidth === 1))).toBe(true);
    await page.locator('.tile').first().click(); expect(await page.locator('#detail').isVisible()).toBe(true);
    expect(await page.locator('#detail').textContent()).toContain('byte-for-byte original');
    // Navigation: javascript: link is text only, mailto query redacted/stripped from contact list, social inferred.
    await page.goto(url + '#links');
    expect(await page.locator('a[href^="javascript:"]').count()).toBe(0);
    expect(await page.locator('a[href="mailto:hello@owned.invalid"]').count()).toBe(1);
    expect(await page.locator('body').textContent()).toContain('LinkedIn');
    // Coverage explains the blocked request in plain language.
    await page.goto(url + '#coverage');
    const coverage = await page.locator('main').textContent();
    expect(coverage).toContain('Request blocked'); expect(coverage).toContain('larger than the per-file size limit');
    // Explorer search across raw records.
    await page.goto(url + '#explore'); await page.locator('input[type=search]').fill('linkedin'); expect(await page.locator('.row').count()).toBe(1);
    expect(await page.evaluate(() => 'targetExecuted' in globalThis)).toBe(false);
    expect(requests).toEqual([]); expect(problems).toEqual([]);
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
}, 60000);
