import { it, expect } from 'vitest';
import { chromium } from 'playwright';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createViewer } from '../packages/exporter/src/viewer.js';

it('offline viewer displays inert hostile text, filters findings and makes no network requests', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wie-viewer-')); const browser = await chromium.launch({ chromiumSandbox: true });
  try {
    const injection = '</script><script>globalThis.targetExecuted=true</script><img src="https://forbidden.invalid/track">';
    const html = createViewer({ resources: [], findings: [{ id: 'copy_0', kind: 'copy', text: injection, tag: 'p', usages: [{ pageUrl: 'https://owned.invalid/', discovery: 'dom' }] }], report: { status: 'success', entries: [], requests: [], unsupported: [], counts: { resources: 0, findings: 1 } } });
    await writeFile(join(directory, 'index.html'), html);
    const page = await browser.newPage(); const requests: string[] = [];
    await page.route('http://**/*', route => { requests.push(route.request().url()); return route.abort(); });
    await page.route('https://**/*', route => { requests.push(route.request().url()); return route.abort(); });
    await page.goto(pathToFileURL(join(directory, 'index.html')).href);
    expect(await page.locator('article').count()).toBe(1);
    expect(await page.locator('article h2').textContent()).toContain(injection);
    expect(await page.evaluate(() => 'targetExecuted' in globalThis)).toBe(false);
    expect(requests).toEqual([]);
    await page.locator('#search').fill('not present'); expect(await page.locator('article').count()).toBe(0);
    await page.locator('#search').fill('forbidden'); expect(await page.locator('article').count()).toBe(1);
  } finally { await browser.close(); await rm(directory, { recursive: true, force: true }); }
});
