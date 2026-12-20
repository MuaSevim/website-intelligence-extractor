import { it, expect } from 'vitest';
import { chromium } from 'playwright';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createViewer } from '../packages/exporter/src/viewer.js';
import { buildProfile } from '../packages/exporter/src/profile.js';
import type { FindingRecord, ResourceRecord, Report } from '../packages/core/src/schemas.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');

it('control center renders hostile data inertly, shows assets, filters, and never touches the network', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wie-viewer-')); const browser = await chromium.launch({ chromiumSandbox: true });
  try {
    const injection = '</script><script>globalThis.targetExecuted=true</script><img src="https://forbidden.invalid/track">';
    await mkdir(join(directory, 'media/images'), { recursive: true });
    await writeFile(join(directory, 'media/images/pixel-aaaa.png'), PNG);
    const usage = [{ pageUrl: 'https://owned.invalid/', discovery: 'dom' as const }];
    const resources: ResourceRecord[] = [{ id: 'resource_0', url: 'https://owned.invalid/pixel.png', mimeType: 'image/png', bytes: PNG.length, sha256: 'a'.repeat(64), localPath: 'media/images/pixel-aaaa.png', representation: 'original' }];
    const findings: FindingRecord[] = [
      { id: 'f0', kind: 'copy', text: injection, tag: 'h1', headingLevel: 1, region: 'main', usages: usage },
      { id: 'f1', kind: 'copy', text: 'Plain visible sentence about rockets', tag: 'p', region: 'main', usages: usage },
      { id: 'f2', kind: 'copy', text: 'We use cookies', tag: 'p', consentCandidate: true, usages: usage },
      { id: 'f3', kind: 'style', color: 'rgb(10, 20, 30)', backgroundColor: 'red;background:url(https://forbidden.invalid/css)', fontFamily: 'Inter, sans-serif', fontSize: '16px', fontWeight: '400', lineHeight: '24px', usages: usage },
      { id: 'f4', kind: 'image', url: 'https://owned.invalid/pixel.png', alt: 'brand logo', role: 'image', resourceId: 'resource_0', width: 1, height: 1, roleHints: [{ role: 'logo-candidate', confidence: 0.7, evidence: ['alt text contains logo/brand', 'observed in header'] }], usages: usage },
      { id: 'f5', kind: 'link', url: 'javascript:globalThis.targetExecuted=true', text: 'evil', usages: usage },
      { id: 'f6', kind: 'link', url: 'mailto:hello@owned.invalid?subject=secret', text: 'mail', usages: usage },
      { id: 'f7', kind: 'link', url: 'https://www.linkedin.com/company/owned', text: 'LinkedIn', usages: usage },
      { id: 'f8', kind: 'metadata', title: 'Owned <b>Title</b>', description: 'Desc', usages: usage }
    ];
    const report: Report = { status: 'partial', entries: [{ phase: 'capture', code: 'REQUEST_BLOCKED', severity: 'warning', message: 'GET https://owned.invalid/x.mp4 — skipped: file is larger than the per-file size limit (1 MB)' }], requests: [{ url: 'https://owned.invalid/x.mp4', method: 'GET', bytes: 0, outcome: 'blocked' }], unsupported: ['closed Shadow DOM'], counts: { resources: 1, findings: findings.length } };
    const profile = buildProfile({ url: 'https://owned.invalid/', capturedAt: '2026-01-01T00:00:00.000Z', resources, findings, report });
    await writeFile(join(directory, 'index.html'), createViewer({ resources, findings, report }, profile));
    const page = await browser.newPage(); const requests: string[] = []; const problems: string[] = [];
    page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); }); page.on('pageerror', e => problems.push(e.message));
    await page.route('http://**/*', route => { requests.push(route.request().url()); return route.abort(); });
    await page.route('https://**/*', route => { requests.push(route.request().url()); return route.abort(); });
    const url = pathToFileURL(join(directory, 'index.html')).href;
    await page.goto(url);
    expect(await page.locator('h1').textContent()).toBe('Owned <b>Title</b>');
    expect(await page.locator('.banner.partial').count()).toBe(1);
    // Content tab: hostile heading shown literally; consent candidates hidden until opted in; search filters.
    await page.goto(url + '#content');
    expect(await page.locator('.block').count()).toBe(2);
    expect(await page.locator('.block').first().textContent()).toContain(injection);
    await page.locator('input[type=checkbox]').nth(1).check(); expect(await page.locator('.block').count()).toBe(3);
    await page.locator('input[type=search]').fill('rockets'); expect(await page.locator('.block').count()).toBe(1);
    // Brand tab: valid colors rendered, hostile CSS value rejected (swatch has no background, no request).
    await page.goto(url + '#brand');
    expect(await page.locator('.swatch').count()).toBeGreaterThan(0);
    expect(await page.locator('.card', { hasText: 'Most common' }).count()).toBe(1);
    const logo = page.locator('.card', { hasText: 'inferred · confidence 0.7' });
    expect(await logo.count()).toBe(1); expect(await logo.textContent()).toContain('alt text contains logo/brand');
    await page.waitForFunction(() => document.querySelector('.card img')?.getAttribute('src') === 'media/images/pixel-aaaa.png');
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
