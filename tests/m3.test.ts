import { it, expect } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startFixture } from '../fixtures/server.js';
import { capturePage } from '../packages/browser/src/capture.js';
import { sanitizeSvg } from '../packages/extractors/src/svg.js';

it('reconstructs nested local and external symbols, rejecting cycles', () => {
  const result = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><defs><symbol id="a"><use href="#b"/></symbol><symbol id="b"><circle r="4"/></symbol></defs><use href="#a"/></svg>');
  expect(result.bytes.toString()).not.toContain('<use'); expect(result.bytes.toString()).toContain('<circle');
  const external = new Map([['sprite.svg', '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="x" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol></svg>']]);
  expect(sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><use href="sprite.svg#x"/></svg>', external).bytes.toString()).toContain('viewBox="0 0 10 10"');
  expect(() => sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg"><symbol id="loop"><use href="#loop"/></symbol><use href="#loop"/></svg>')).toThrow(/cyclic|budget/);
});
it('observes nested open shadows, copy regions, responsive dark mode and logo evidence', async () => {
  const root = await mkdtemp(join(tmpdir(), 'wie-m3-')); const fixture = await startFixture('semantics');
  try {
    const result = await capturePage(fixture.origin, root, { viewport: 'mobile', colorScheme: 'dark', screenshot: true });
    expect(result.report.entries).toEqual([]);
    expect(result.findings).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'copy', text: 'Nested shadow copy' }),
      expect.objectContaining({ kind: 'copy', text: 'Hidden reference copy', hidden: true }),
      expect.objectContaining({ kind: 'copy', text: 'Cookie preference sample', consentCandidate: true }),
      expect.objectContaining({ kind: 'image', alt: 'Owned brand logo', roleHints: [expect.objectContaining({ role: 'logo-candidate', evidence: expect.arrayContaining(['observed in header']) })] }),
      expect.objectContaining({ kind: 'style', color: 'rgb(240, 240, 240)' }),
      expect.objectContaining({ kind: 'image', url: fixture.origin + '/small.png', resourceId: expect.any(String) })
    ]));
    expect(result.findings.filter(f => f.kind === 'svg').length).toBeGreaterThanOrEqual(2);
    expect(result.findings.every(f => f.usages.every(u => u.viewport === 'mobile' && u.colorScheme === 'dark'))).toBe(true);
    expect(result.resources).toEqual(expect.arrayContaining([expect.objectContaining({ purpose: 'screenshot', representation: 'rendered', mimeType: 'image/png' })]));
  } finally { await fixture.close(); await rm(root, { recursive: true, force: true }); }
});
