import { expect, it } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { crawlCandidate, crawlSite, sitemapUrls } from '../packages/core/src/crawl.js';
import { Budgets } from '../packages/core/src/schemas.js';
import { FixtureTransport } from '../packages/browser/src/transport.js';
import { capturePage } from '../packages/browser/src/capture.js';
import { exportCapture } from '../packages/exporter/src/export.js';
import { startFixture } from '../fixtures/server.js';

it('crawl discovery refuses foreign, query/action and unsafe sitemap input', () => {
  for (const url of ['https://foreign.invalid/', 'http://127.0.0.1/?action=delete', 'http://127.0.0.1/logout', 'file:///secret', 'http://127.0.0.1/image.png']) expect(crawlCandidate(url, 'http://127.0.0.1')).toBeUndefined();
  expect(() => sitemapUrls('<!DOCTYPE x><urlset/>', 'http://127.0.0.1')).toThrow('DTD');
  expect(() => sitemapUrls('<sitemapindex/>', 'http://127.0.0.1')).toThrow('URL-set');
});
it('crawls owned sitemap pages, respects robots, deduplicates copy/assets and verifies site ZIP', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wie-crawl-')); const fixture = await startFixture('crawl');
  try {
    const transport = new FixtureTransport(fixture.origin, Budgets.parse({}));
    const data = await crawlSite(fixture.origin, directory, transport, (url, path, scoped, signal) => capturePage(url, path, { transport: scoped, signal }), 3);
    expect(data.report.entries).toEqual([]); expect(data.pages).toHaveLength(2);
    expect(fixture.hits).toContain('/robots.txt'); expect(fixture.hits).toContain('/sitemap.xml'); expect(fixture.hits).not.toContain('/private');
    const home = data.findings.filter(f => f.kind === 'copy' && f.text === 'Home'); expect(home).toHaveLength(1); expect(home[0]!.usages).toHaveLength(2);
    expect(data.resources).toHaveLength(2); expect(new Set(data.resources.map(r => r.localPath)).size).toBe(1);
    const output = await exportCapture(directory, fixture.origin, data); const members = unzipSync(await readFile(output.zipPath));
    expect(Object.keys(members).sort()).toEqual(output.manifest.files); expect(members['structure/pages.json']).toBeDefined(); expect(members['copy/global.json']).toBeDefined();
  } finally { await fixture.close(); await rm(directory, { recursive: true, force: true }); await rm(`${directory}.zip`, { force: true }); }
});
