import { expect, it } from 'vitest';
import { buildBrief, buildProfile, parseColor } from '../packages/exporter/src/profile.js';
import { SiteProfile, type FindingRecord, type Report } from '../packages/core/src/schemas.js';
import { describeFailure } from '../packages/browser/src/isolation.js';

const usage = [{ pageUrl: 'https://www.acme.test/', discovery: 'dom' as const }];
const report: Report = { status: 'partial', entries: [{ phase: 'capture', code: 'ASSET_SKIPPED', severity: 'warning', message: 'x' }], requests: [{ url: 'https://acme.test/a.mp4', method: 'GET', bytes: 0, outcome: 'blocked' }, { url: 'https://acme.test/', method: 'GET', status: 200, bytes: 10, outcome: 'received' }], unsupported: ['closed Shadow DOM'], counts: { resources: 1, findings: 0 } };

it('parses colors and ranks observed palette, type, navigation and contact points', () => {
  expect(parseColor('rgb(255, 0, 16)')).toEqual({ hex: '#ff0010', alpha: 1 });
  expect(parseColor('rgba(0, 0, 0, 0.5)')).toEqual({ hex: '#000000', alpha: 0.5 });
  expect(parseColor('rgb(0 0 0 / 40%)').alpha).toBeCloseTo(0.4); expect(parseColor('oklch(1 0 0)')).toEqual({ alpha: 1 });
  const style = (color: string, bg: string, family = 'Inter, sans-serif'): FindingRecord => ({ id: 's', kind: 'style', color, backgroundColor: bg, fontFamily: family, fontSize: '16px', fontWeight: '400', lineHeight: '24px', usages: usage });
  const findings: FindingRecord[] = [
    style('rgb(10, 10, 10)', 'rgba(0, 0, 0, 0)'), style('rgb(10, 10, 10)', 'rgb(255, 255, 255)'), style('rgb(200, 0, 0)', 'rgb(255, 255, 255)', '"Playfair Display", serif'),
    { id: 'l1', kind: 'link', url: 'mailto:hi@acme.test?subject=x', text: 'Email', usages: usage }, { id: 'l2', kind: 'link', url: 'tel:+15550100', text: 'Call', usages: usage },
    { id: 'l3', kind: 'link', url: 'https://x.com/acme', text: 'X', usages: usage }, { id: 'l4', kind: 'link', url: 'https://www.acme.test/pricing', text: 'Pricing', usages: usage }, { id: 'l5', kind: 'link', url: 'https://other.test/', text: 'Partner', usages: usage }, { id: 'l6', kind: 'link', url: 'javascript:void(0)', text: 'bad', usages: usage },
    { id: 'c1', kind: 'copy', text: 'Hello world', tag: 'h1', headingLevel: 1, region: 'main', usages: usage }, { id: 'c2', kind: 'copy', text: 'Hidden', tag: 'p', hidden: true, usages: usage },
    { id: 'm', kind: 'metadata', title: 'Acme', description: 'We make anvils', usages: usage },
    { id: 'sd', kind: 'structured-metadata', openGraph: { 'og:title': 'Acme' }, jsonLd: [JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: 'Acme Inc', url: 'https://www.acme.test', sameAs: ['https://www.linkedin.com/company/acme?trk=1'], address: { streetAddress: '1 Road', addressLocality: 'Town' } }] }), '{broken'], usages: usage }
  ];
  const profile = buildProfile({ url: 'https://www.acme.test/', capturedAt: '2026-01-01T00:00:00.000Z', resources: [], findings, report });
  expect(SiteProfile.parse(profile)).toEqual(profile);
  expect(profile.brand.colors[0]).toMatchObject({ hex: '#0a0a0a', asText: 2 }); expect(profile.brand.colors.some(c => c.alpha === 0)).toBe(false);
  expect(profile.brand.paletteSummary).toMatchObject({ basis: 'inferred', background: '#ffffff', text: '#0a0a0a' });
  expect(profile.brand.typography.map(t => t.family)).toEqual(['Inter', 'Playfair Display']);
  expect(profile.navigation.contact).toEqual({ emails: ['hi@acme.test'], phones: ['+15550100'] });
  expect(profile.navigation.internal.map(l => l.text)).toEqual(['Pricing']); expect(profile.navigation.external.map(l => l.text)).toEqual(['Partner']);
  expect(profile.navigation.social.map(s => s.network).sort()).toEqual(['LinkedIn', 'X / Twitter']);
  expect(profile.identity.structuredData[0]).toMatchObject({ type: 'Organization', name: 'Acme Inc', address: '1 Road, Town' });
  expect(profile.content).toMatchObject({ headlines: [{ level: 1, text: 'Hello world' }], counts: { blocks: 1, hidden: 1 } });
  expect(profile.coverage.requestsBlocked).toEqual([{ method: 'GET', url: 'https://acme.test/a.mp4' }]);
  expect(profile.coverage.caveat).toContain('Partial');
  const brief = buildBrief(profile); expect(brief).toContain('# Website brief — Acme'); expect(brief).toContain('We make anvils'); expect(brief).toContain('inferred');
});

it('describes failures with a fixed vocabulary that never echoes raw error text', () => {
  expect(describeFailure(new Error('Destination resolves to a non-public address'))).toContain('not a public');
  expect(describeFailure(new Error('Decoded response byte budget exceeded'))).toContain('size limit');
  expect(describeFailure(new Error('Aggregate download budget exceeded'))).toContain('total download limit');
  expect(describeFailure(new Error('Unsafe request method blocked'))).toContain('GET and HEAD');
  expect(describeFailure(new Error('Target protection/rate-limit response: 429'))).toContain('backed off');
  expect(describeFailure(new Error('secret-internal-path /etc/passwd'))).toBe('failed: network error');
});

import { parseDataUrl, storeInlineImages } from '../packages/browser/src/inline.js';
it('decodes inline data: images, drops empty ones and keeps manifests compact', async () => {
  expect(parseDataUrl('data:,', 1000)).toMatchObject({ body: Buffer.alloc(0) });
  expect(parseDataUrl('data:image/svg+xml;utf8,%3Csvg%2F%3E', 1000)).toMatchObject({ mime: 'image/svg+xml' });
  expect(parseDataUrl('data:image/png;base64,' + 'A'.repeat(5000), 100)).toBe('too-large'); expect(parseDataUrl('not a data url', 100)).toBeUndefined();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
  const stored: Array<[string, string]> = []; const warnings: string[] = [];
  const store = { store: async (url: string, body: Buffer, mime: string) => { stored.push([url, mime]); return body.length ? { id: 'resource_0', url, mimeType: mime, bytes: body.length, sha256: 'a'.repeat(64), localPath: 'media/images/x-aaaa.png', representation: 'original' as const } : undefined; }, warn: (code: string) => { warnings.push(code); } };
  const image = (url: string): FindingRecord => ({ id: '', kind: 'image', url, alt: '', role: 'image', usages: [{ pageUrl: 'https://a.test/', discovery: 'dom' }] });
  const out = await storeInlineImages([image('data:,'), image('data:image/png;base64,' + png.toString('base64')), image('https://a.test/x.png'), image('data:image/png;base64,' + 'A'.repeat(5000))], store, 1000);
  expect(out.map(f => (f as { url: string }).url)).toEqual([expect.stringMatching(/^data:image\/png;inline-[a-f0-9]{12}$/), 'https://a.test/x.png', 'data:inline-too-large']);
  expect((out[0] as { resourceId?: string }).resourceId).toBe('resource_0'); expect(stored).toHaveLength(1); expect(warnings).toEqual(['INLINE_ASSET_SKIPPED']);
});
