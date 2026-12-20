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

import { buildDesign, buildTokenFiles, contrastRatio } from '../packages/exporter/src/design.js';

const designUsage = [{ pageUrl: 'https://owned.invalid/', discovery: 'computed-style' as const }];
type StyleFinding = Extract<FindingRecord, { kind: 'style' }>;
const style = (over: Partial<StyleFinding>): StyleFinding => ({ id: 's', kind: 'style', color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)', fontFamily: 'Inter, sans-serif', fontSize: '16px', fontWeight: '400', lineHeight: '24px', usages: designUsage, ...over });

it('derives a design system: area-weighted merged palette, honest accent, contrast on the real backdrop', () => {
  const styles = [
    style({ tag: 'section', hasText: false, color: '', backgroundColor: 'rgb(10, 10, 10)', area: 900000, occurrences: 4 }),
    style({ tag: 'div', hasText: false, color: '', backgroundColor: 'rgb(12, 11, 10)', area: 100000, occurrences: 2 }), // near-duplicate of the canvas: merged
    style({ tag: 'p', hasText: true, color: 'rgb(240, 240, 240)', backdrop: 'rgb(10, 10, 10)', occurrences: 8 }),
    style({ tag: 'a', hasText: true, color: 'rgb(0, 0, 238)', backdrop: 'rgb(10, 10, 10)', occurrences: 3 }), // default browser link blue is not a brand accent
    style({ tag: 'h1', hasText: true, color: 'rgb(240, 240, 240)', backdrop: 'rgb(255, 255, 255)', fontSize: '48px', fontWeight: '700', letterSpacing: '-1px', occurrences: 1 })
  ];
  const copy: Extract<FindingRecord, { kind: 'copy' }>[] = [{ id: 'c', kind: 'copy', text: 'A very long headline that goes on and on without any sign of stopping for ever and ever amen', tag: 'h1', usages: designUsage }];
  const d = buildDesign({ styles, fonts: [], tokens: [], copy, resources: [] });
  const canvas = d.palette.find(c => c.roles.includes('canvas'))!;
  expect(canvas.hex).toBe('#0a0a0a'); expect(canvas.merged).toBe(1); expect(canvas.surfaceShare).toBeGreaterThan(0.95);
  expect(d.palette.find(c => c.roles.includes('text'))?.hex).toBe('#f0f0f0');
  expect(d.accent.detected).toBe(false); expect(d.palette.some(c => c.roles.includes('accent'))).toBe(false);
  expect(d.palette.every(c => c.basis === 'inferred')).toBe(true);
  // Light text on a white backdrop is a real failure and must be reported as such; the pair uses the backdrop, not the canvas.
  const bad = d.contrast.find(c => c.background === '#ffffff')!; expect(bad.aa).toBe(false); expect(bad.ratio).toBeLessThan(1.5);
  expect(contrastRatio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 0);
  const h1 = d.typeScale[0]!; expect(h1.tag).toBe('h1'); expect(h1.role).toBe('heading'); expect(h1.sample!.endsWith('…')).toBe(true); expect(h1.sample!.length).toBeLessThanOrEqual(91);
});

it('exports design tokens as W3C JSON and CSS, with inferred names and no raw page strings in selectors', () => {
  const styles = [style({ tag: 'section', hasText: false, color: '', backgroundColor: 'rgb(255, 255, 255)', area: 100000, occurrences: 1 }), style({ tag: 'div', hasText: false, color: '', backgroundColor: 'rgb(255, 90, 31)', area: 10, occurrences: 1, borderRadius: '12px', boxShadow: 'rgba(0, 0, 0, 0.2) 0px 4px 12px 0px' }), style({ tag: 'p', hasText: true, backdrop: 'rgb(255, 255, 255)', occurrences: 2 })];
  const tokens: Extract<FindingRecord, { kind: 'design-token' }>[] = [{ id: 't', kind: 'design-token', name: '--brand', value: '#ff5a1f', tokenType: 'custom-property', scope: ':root', source: 'https://owned.invalid/a.css?token=secret', usages: designUsage }, { id: 'u', kind: 'design-token', name: 'min-width', value: '768px', tokenType: 'breakpoint', source: 'https://owned.invalid/a.css', usages: designUsage }];
  const report: Report = { status: 'success', entries: [], requests: [], counts: { resources: 0, findings: 0 }, unsupported: [] };
  const profile = buildProfile({ url: 'https://owned.invalid/', capturedAt: '2026-01-01T00:00:00.000Z', resources: [], findings: [...styles, ...tokens], report });
  expect(profile.profileVersion).toBe('1.1.0'); expect(profile.design.tokens.every(t => !t.source.includes('secret'))).toBe(true);
  const files = buildTokenFiles(profile); const json = JSON.parse(files.json);
  expect(json.color.accent.$type).toBe('color'); expect(json.radius['r-1'].$value).toBe('12px'); expect(json.breakpoint['min-width-768px'].$value).toBe('768px'); expect(json['site-custom-properties'].brand.$value).toBe('#ff5a1f');
  expect(files.css).toContain(':root {'); expect(files.css).toMatch(/--color-accent: #ff5a1f;/); expect(files.css).toContain('--radius-1: 12px;');
});
