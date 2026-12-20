import { it, expect } from 'vitest';
import { mkdtemp, readFile, rm, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { unzipSync } from 'fflate';
import { startFixture, pixel } from '../fixtures/server.js';
import { captureFixture, capturePage } from '../packages/browser/src/capture.js';
import { FixtureTransport } from '../packages/browser/src/transport.js';
import { prepareOutput, exportCapture } from '../packages/exporter/src/export.js';
import { Budgets, ExportManifest, Diagnostics } from '../packages/core/src/schemas.js';

it('captures rendered fixture, deduplicates exact bytes and verifies ZIP references', async () => {
  const root = await mkdtemp(join(tmpdir(), 'wie-integration-')); const fixture = await startFixture();
  try {
    const directory = await prepareOutput(join(root, 'capture'));
    const result = await captureFixture(fixture.origin, directory);
    expect(result.report.entries).toEqual([]);
    expect(result.report.status).toBe('success');
    expect(result.report.requests).toEqual(expect.arrayContaining([expect.objectContaining({ url: fixture.origin + '/style.css', status: 200, outcome: 'received' })]));
    expect(result.resources.filter(r => r.mimeType === 'image/png')).toHaveLength(2);
    expect(new Set(result.resources.filter(r => r.mimeType === 'image/png').map(r => r.sha256)).size).toBe(1);
    expect(result.findings).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'copy', text: 'Website inventory fixture', headingLevel: 1 }), expect.objectContaining({ kind: 'image', role: 'background', resourceId: expect.any(String) })]));
    const output = await exportCapture(directory, fixture.origin, result);
    const members = unzipSync(await readFile(output.zipPath));
    const manifest = ExportManifest.parse(JSON.parse(Buffer.from(members['manifest.json']!).toString()));
    expect(Object.keys(members).sort()).toEqual(manifest.files);
    expect(Diagnostics.parse(JSON.parse(Buffer.from(members['report.json']!).toString())).counts.resources).toBe(result.resources.length);
    for (const resource of manifest.resources.filter(r => r.mimeType === 'image/png')) expect(Buffer.from(members[resource.localPath]!)).toEqual(pixel);
    expect((await readdir(join(directory, 'media/images'))).filter(name => name.endsWith('.png'))).toHaveLength(1);
    expect(Buffer.from(members['copy/text-flat.txt']!).toString()).toContain('Local content with provenance.');
    expect(Object.keys(members).filter(name => /\.(html|js)$/.test(name))).toEqual(['index.html']);
    await expect(prepareOutput(directory)).rejects.toThrow();
    const corruptDirectory = await prepareOutput(join(root, 'corrupt'));
    for (const resource of result.resources) await writeFile(join(corruptDirectory, resource.localPath), await readFile(join(directory, resource.localPath)));
    await writeFile(join(corruptDirectory, result.resources[0]!.localPath), 'corrupted bytes');
    await expect(exportCapture(corruptDirectory, fixture.origin, result)).rejects.toThrow('integrity');
  } finally { await fixture.close(); await rm(root, { recursive: true, force: true }); }
});

it('streams with byte caps, refuses forbidden methods and does not follow redirect destinations', async () => {
  let reached = 0;
  const server = createServer((req, res) => {
    reached++;
    if (req.url === '/redirect') res.writeHead(302, { location: 'http://169.254.169.254/secret' }).end();
    else res.end(Buffer.alloc(4096));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('bind failed');
  const origin = `http://127.0.0.1:${address.port}`;
  try {
    const transport = new FixtureTransport(origin, Budgets.parse({ maxResponseBytes: 100 }));
    const redirect = await transport.fetch(origin + '/redirect', 'GET');
    expect(redirect.status).toBe(302);
    await expect(transport.fetch(redirect.headers.location!, 'GET')).rejects.toThrow('policy');
    await expect(transport.fetch(origin, 'POST')).rejects.toThrow('policy');
    expect(reached).toBe(1);
    await expect(transport.fetch(origin, 'GET')).rejects.toThrow('budget');
  } finally { await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); }
});

it('closes Chromium and returns a failed report on cancellation', async () => {
  const root = await mkdtemp(join(tmpdir(), 'wie-cancel-')); const fixture = await startFixture();
  try { const controller = new AbortController(); controller.abort(); const result = await captureFixture(fixture.origin, root, controller.signal); expect(result.report.status).toBe('failed'); expect(result.resources).toHaveLength(0); }
  finally { await fixture.close(); await rm(root, { recursive: true, force: true }); }
});

it('keeps the capture, as partial, when the page is slow to finish loading', async () => {
  const sockets = new Set<import('node:net').Socket>();
  const server = createServer((req, res) => {
    if (req.url === '/hang.png') return; // never answered: the page cannot fire `load` until the broker gives up
    res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Slow page</title><h1>Hello from a slow page</h1><img src="/hang.png" alt="never arrives">');
  });
  server.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('bind failed');
  const root = await mkdtemp(join(tmpdir(), 'wie-slow-'));
  try {
    const directory = await prepareOutput(join(root, 'capture'));
    const result = await capturePage(`http://127.0.0.1:${address.port}`, directory, { budgets: { timeMs: 6000 } });
    expect(result.report.entries.map(e => e.code)).toContain('PAGE_LOAD_SLOW');
    expect(result.report.entries.map(e => e.code)).not.toContain('CAPTURE_FAILED');
    expect(result.report.status).toBe('partial');
    expect(result.findings).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'copy', text: 'Hello from a slow page' })]));
  } finally { for (const socket of sockets) socket.destroy(); await new Promise<void>(resolve => server.close(() => resolve())); await rm(root, { recursive: true, force: true }); }
}, 30000);
