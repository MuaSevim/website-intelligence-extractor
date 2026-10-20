import { it, expect } from 'vitest';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { startFixture, expected } from '../fixtures/server.js';
import { captureFixture } from '../packages/browser/src/capture.js';
import { exportCapture, prepareOutput } from '../packages/exporter/src/export.js';
import { sanitizeSvg } from '../packages/extractors/src/svg.js';
import { inspectCss } from '../packages/extractors/src/css.js';

it.each(['static', 'spa', 'css-heavy'] as const)('measures M2 resource/copy recall on owned %s fixture', async name => {
  const root = await mkdtemp(join(tmpdir(), 'wie-m2-')); const server = await startFixture(name);
  try {
    const directory = await prepareOutput(join(root, 'capture'));
    const result = await captureFixture(server.origin, directory);
    expect(result.report.entries).toEqual([]);
    expect(result.report.status).toBe('success');
    const wanted = expected[name];
    const assets = wanted.assets.filter(path => result.resources.some(resource => resource.url === server.origin + path));
    const copy = wanted.copy.filter(text => result.findings.some(f => f.kind === 'copy' && f.text === text));
    const resourceRecall = assets.length / wanted.assets.length;
    const copyRecall = copy.length / wanted.copy.length;
    console.log(JSON.stringify({ fixture: name, expectedAssets: wanted.assets.length, foundAssets: assets.length, resourceRecall, expectedCopy: wanted.copy.length, foundCopy: copy.length, copyRecall }));
    expect(resourceRecall).toBeGreaterThanOrEqual(0.95); expect(copyRecall).toBeGreaterThanOrEqual(0.98);
    if (name === 'css-heavy') {
      expect(result.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({ kind: 'font', resourceId: expect.any(String) }),
        expect.objectContaining({ kind: 'style', color: 'rgb(18, 52, 86)' }),
        expect.objectContaining({ kind: 'image', role: 'pseudo', resourceId: expect.any(String) }),
        expect.objectContaining({ kind: 'image', role: 'responsive', resourceId: expect.any(String) }),
        expect.objectContaining({ kind: 'svg', resourceId: expect.any(String) }),
        expect.objectContaining({ kind: 'structured-metadata', openGraph: expect.objectContaining({ 'og:title': 'CSS fixture' }), jsonLd: [expect.stringContaining('Organization')] })
      ]));
    }
    const output = await exportCapture(directory, server.origin, result);
    const members = unzipSync(await readFile(output.zipPath));
    expect(Object.keys(members).sort()).toEqual(output.manifest.files);
    for (const resource of result.resources) expect(createHash('sha256').update(members[resource.localPath]!).digest('hex')).toBe(resource.sha256);
  } finally { await server.close(); await rm(root, { recursive: true, force: true }); }
});

it('reports partial capture for a blocked fixture subresource', async () => {
  const root = await mkdtemp(join(tmpdir(), 'wie-blocked-')); const server = await startFixture('blocked');
  try {
    const result = await captureFixture(server.origin, root);
    expect(result.report.status).toBe('partial');
    expect(result.report.requests.some(r => r.url.includes(':1/') && r.outcome === 'received')).toBe(false);
    expect(result.report.entries.some(e => e.code === 'REQUEST_BLOCKED')).toBe(true);
  } finally { await server.close(); await rm(root, { recursive: true, force: true }); }
});

it('rebuilds a passive SVG subset and rejects DTD/malformed input', () => {
  const result = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><foreignObject><div>unsafe</div></foreignObject><use href="http://127.0.0.1"/><rect width="10" height="10" fill="url(http://bad)"/><circle r="4" style="fill:red"/></svg>');
  expect(result.changed).toBe(true);
  expect(result.bytes.toString()).not.toMatch(/script|foreignObject|onload|href|http:\/\/bad|style=/);
  expect(result.bytes.toString()).toContain('<rect');
  expect(() => sanitizeSvg('<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///secret">]><svg/>')).toThrow();
  expect(() => sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><g></svg>')).toThrow();
});

it('parses stylesheet-relative backgrounds and font declarations with bounded AST traversal', () => {
  const refs = inspectCss('@font-face{font-family:Owned;src:url(../font.woff2);font-weight:700} .x{background:url(./paint.png)}', 'http://127.0.0.1:1234/css/main.css');
  expect(refs).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'font', family: 'Owned', weight: '700', url: 'http://127.0.0.1:1234/font.woff2' }), expect.objectContaining({ kind: 'image', url: 'http://127.0.0.1:1234/css/paint.png' })]));
});
