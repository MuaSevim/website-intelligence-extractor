import { SiteProfile, type FindingRecord, type PageRecord, type Report, type ResourceRecord, type SiteProfileRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
import { buildDesign, parseColor } from './design.js';

export interface ProfileInput { url: string; capturedAt: string; resources: ResourceRecord[]; findings: FindingRecord[]; report: Report; pages?: PageRecord[]; viewport?: 'desktop' | 'mobile'; colorScheme?: 'light' | 'dark' }

const ABOUT = 'One-file summary of a website as observed by a real browser. Every item is either OBSERVED (read directly from the page/network) or explicitly marked basis:"inferred" (a heuristic guess with evidence). Nothing here is a claim of complete coverage: read coverage first. Asset files are referenced by relative localPath inside this export.';
const RIGHTS = 'Observed assets, copy, fonts and logos belong to their owners. Use this profile for research and reference; obtain permission before reusing third-party material.';
const SOCIAL: Array<[RegExp, string]> = [
  [/(^|\.)(x|twitter)\.com$/, 'X / Twitter'], [/(^|\.)facebook\.com$/, 'Facebook'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)linkedin\.com$/, 'LinkedIn'],
  [/(^|\.)youtube\.com$|^youtu\.be$/, 'YouTube'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)github\.com$/, 'GitHub'], [/(^|\.)threads\.net$/, 'Threads'],
  [/(^|\.)pinterest\.com$/, 'Pinterest'], [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)discord\.(gg|com)$/, 'Discord'], [/(^|\.)t\.me$/, 'Telegram'], [/(^|\.)medium\.com$/, 'Medium']
];

export { parseColor };

const host = (value: string) => { try { return new URL(value).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const firstFamily = (stack: string) => (stack.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');
const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
function jsonLdSummary(raw: string[]): SiteProfileRecord['identity']['structuredData'] {
  const out: SiteProfileRecord['identity']['structuredData'] = [];
  const visit = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 4 || out.length >= 20) return;
    if (Array.isArray(node)) { for (const item of node.slice(0, 50)) visit(item, depth + 1); return; }
    const o = node as Record<string, unknown>;
    if (Array.isArray(o['@graph'])) visit(o['@graph'], depth + 1);
    const str = (v: unknown): string | undefined => typeof v === 'string' ? v.slice(0, 500) : v && typeof v === 'object' && typeof (v as Record<string, unknown>)['url'] === 'string' ? String((v as Record<string, unknown>)['url']).slice(0, 500) : undefined;
    const type = Array.isArray(o['@type']) ? o['@type'].filter(t => typeof t === 'string').join(', ') : str(o['@type']);
    if (!type && !o['name']) return;
    const addr = o['address'];
    const address = typeof addr === 'string' ? addr : addr && typeof addr === 'object' ? Object.values(addr as Record<string, unknown>).filter(v => typeof v === 'string' && !v.startsWith('http')).join(', ') : undefined;
    const sameAs = (Array.isArray(o['sameAs']) ? o['sameAs'] : typeof o['sameAs'] === 'string' ? [o['sameAs']] : []).filter((v): v is string => typeof v === 'string').slice(0, 30).map(v => redactUrl(v));
    const entry: SiteProfileRecord['identity']['structuredData'][number] = { sameAs };
    for (const [key, value] of [['type', type], ['name', str(o['name'])], ['url', str(o['url'])], ['logo', str(o['logo'])], ['telephone', str(o['telephone'])], ['email', str(o['email'])], ['address', address]] as const) if (value) (entry as Record<string, unknown>)[key] = value;
    out.push(entry);
  };
  for (const text of raw) { try { visit(JSON.parse(text), 0); } catch { /* malformed JSON-LD is reported by capture diagnostics */ } }
  return out;
}

export function buildProfile(input: ProfileInput): SiteProfileRecord {
  const { findings, resources, report } = input;
  const byId = new Map(resources.map(r => [r.id, r]));
  const siteHost = host(input.url);
  const meta = findings.find((f): f is Extract<FindingRecord, { kind: 'metadata' }> => f.kind === 'metadata');
  const structured = findings.find((f): f is Extract<FindingRecord, { kind: 'structured-metadata' }> => f.kind === 'structured-metadata');
  const images = findings.filter((f): f is Extract<FindingRecord, { kind: 'image' }> => f.kind === 'image');
  const copy = findings.filter((f): f is Extract<FindingRecord, { kind: 'copy' }> => f.kind === 'copy');
  const styles = findings.filter((f): f is Extract<FindingRecord, { kind: 'style' }> => f.kind === 'style');
  const tokens = findings.filter((f): f is Extract<FindingRecord, { kind: 'design-token' }> => f.kind === 'design-token');
  const svgFindings = findings.filter((f): f is Extract<FindingRecord, { kind: 'svg' }> => f.kind === 'svg');
  const fonts = findings.filter((f): f is Extract<FindingRecord, { kind: 'font' }> => f.kind === 'font');
  const links = findings.filter((f): f is Extract<FindingRecord, { kind: 'link' }> => f.kind === 'link');

  // Colors: observed computed values, ranked by how often they were sampled.
  const colorMap = new Map<string, { asText: number; asBackground: number }>();
  const bump = (css: string, field: 'asText' | 'asBackground', n: number) => { const e = colorMap.get(css) ?? { asText: 0, asBackground: 0 }; e[field] += n; colorMap.set(css, e); };
  for (const s of styles) { const n = s.occurrences ?? 1; if (s.hasText !== false) bump(s.color, 'asText', n); bump(s.backgroundColor, 'asBackground', n); }
  const colors = [...colorMap.entries()].map(([css, n]) => ({ css, ...parseColor(css), ...n, total: n.asText + n.asBackground })).filter(c => c.alpha > 0)
    .sort((a, b) => b.total - a.total || a.css.localeCompare(b.css)).slice(0, 40).map(c => ({ css: c.css, ...(c.hex ? { hex: c.hex } : {}), alpha: Number(c.alpha.toFixed(2)), asText: c.asText, asBackground: c.asBackground, total: c.total }));
  const opaque = colors.filter(c => c.alpha === 1 && c.hex);
  const bg = opaque.filter(c => c.asBackground).sort((a, b) => b.asBackground - a.asBackground)[0];
  const fg = colors.filter(c => c.asText && c.hex).sort((a, b) => b.asText - a.asText)[0];

  // Typography
  const families = new Map<string, { uses: number; styles: Map<string, { fontSize: string; fontWeight: string; lineHeight: string; count: number }> }>();
  for (const s of styles) {
    if (s.hasText === false) continue;
    const family = firstFamily(s.fontFamily); if (!family) continue; const n = s.occurrences ?? 1;
    const entry = families.get(family) ?? { uses: 0, styles: new Map() }; entry.uses += n;
    const key = `${s.fontSize}|${s.fontWeight}|${s.lineHeight}`; const st = entry.styles.get(key) ?? { fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight, count: 0 }; st.count += n; entry.styles.set(key, st);
    families.set(family, entry);
  }
  const typography = [...families.entries()].sort((a, b) => b[1].uses - a[1].uses).slice(0, 12).map(([family, e]) => ({
    family, uses: e.uses, styles: [...e.styles.values()].sort((a, b) => b.count - a.count).slice(0, 10),
    files: fonts.filter(f => f.family.toLowerCase() === family.toLowerCase()).map(f => ({ weight: f.weight, style: f.style, url: f.url, ...(f.resourceId && byId.get(f.resourceId) ? { localPath: byId.get(f.resourceId)!.localPath } : {}) }))
  }));

  // Brand marks
  const logoCandidates = [...images, ...svgFindings].filter(i => i.roleHints?.some(h => h.role === 'logo-candidate')).map(i => {
    const hint = i.roleHints!.find(h => h.role === 'logo-candidate')!; const resource = i.resourceId ? byId.get(i.resourceId) : undefined;
    return { basis: 'inferred' as const, confidence: Number(hint.confidence.toFixed(2)), evidence: hint.evidence, url: i.kind === 'image' ? i.url : (resource ? redactUrl(resource.url) : ''), alt: i.kind === 'image' ? i.alt : 'inline SVG', ...(resource ? { localPath: resource.localPath } : {}) };
  }).filter((c, i, all) => all.findIndex(o => o.localPath === c.localPath && (c.localPath || o.url === c.url)) === i).sort((a, b) => b.confidence - a.confidence);
  const icons = images.filter(i => i.role === 'icon').map(i => ({ url: i.url, ...(i.resourceId && byId.get(i.resourceId) ? { localPath: byId.get(i.resourceId)!.localPath } : {}) }));

  // Content
  const visible = copy.filter(c => !c.hidden && !c.consentCandidate);
  const regions = new Map<string, string[]>();
  for (const c of visible) { const key = c.region ?? 'body'; const list = regions.get(key) ?? []; if (!list.includes(c.text)) list.push(c.text); regions.set(key, list); }
  const order = ['header', 'nav', 'main', 'body', 'footer'];
  const sections = [...regions.entries()].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99)).map(([region, blocks]) => ({ region, blocks }));
  const headlines = visible.filter(c => c.headingLevel).map(c => ({ level: c.headingLevel!, text: c.text, ...(c.usages[0]?.pageUrl ? { page: c.usages[0].pageUrl } : {}) }));

  // Navigation
  const seen = new Set<string>(); const internal: Array<{ text: string; url: string }> = []; const external: Array<{ text: string; url: string }> = [];
  const social: SiteProfileRecord['navigation']['social'] = []; const emails = new Set<string>(); const phones = new Set<string>();
  for (const l of links) {
    const text = l.text.replace(/\s+/g, ' ').trim(); const key = `${l.url}|${text}`; if (seen.has(key)) continue; seen.add(key);
    if (/^mailto:/i.test(l.url)) { emails.add(l.url.slice(7).split('?')[0]!); continue; }
    if (/^tel:/i.test(l.url)) { phones.add(l.url.slice(4).split('?')[0]!); continue; }
    if (!/^https?:/i.test(l.url)) continue;
    const h = host(l.url); const network = SOCIAL.find(([re]) => re.test(h));
    if (network) social.push({ network: network[1], text, url: l.url, basis: 'inferred' });
    else if (h === siteHost || h.endsWith('.' + siteHost)) internal.push({ text, url: l.url }); else external.push({ text, url: l.url });
  }
  for (const entry of structured ? jsonLdSummary(structured.jsonLd) : []) for (const url of entry.sameAs) {
    const network = SOCIAL.find(([re]) => re.test(host(url))); if (network && !social.some(s => s.url === url)) social.push({ network: network[1], text: entry.name ?? '', url, basis: 'inferred' });
  }

  // Media inventory
  const usedBy = new Map<string, number>(); const detail = new Map<string, { alt?: string; width?: number; height?: number; role?: string }>();
  for (const f of findings) {
    if (!('resourceId' in f) || !f.resourceId) continue;
    usedBy.set(f.resourceId, (usedBy.get(f.resourceId) ?? 0) + 1);
    if (f.kind === 'image' && !detail.has(f.resourceId)) detail.set(f.resourceId, { alt: f.alt, ...(f.width ? { width: f.width } : {}), ...(f.height ? { height: f.height } : {}), role: f.role });
  }
  const media = resources.map(r => {
    const kind = r.purpose === 'screenshot' ? 'screenshot' as const : r.mimeType === 'image/svg+xml' ? 'svg' as const : /^font\/|font/i.test(r.mimeType) || r.localPath.startsWith('media/fonts/') ? 'font' as const : 'image' as const;
    return { id: r.id, kind, localPath: r.localPath, url: redactUrl(r.url), mimeType: r.mimeType, bytes: r.bytes, sha256: r.sha256, representation: r.representation, ...detail.get(r.id), usedBy: usedBy.get(r.id) ?? 0 };
  });

  const blocked = report.requests.filter(r => r.outcome === 'blocked').map(r => ({ method: r.method, url: r.url }));
  return SiteProfile.parse({
    profileVersion: '1.1.0', about: ABOUT,
    site: { url: redactUrl(input.url), host: siteHost, capturedAt: input.capturedAt, status: report.status, title: meta?.title ?? '', description: meta?.description ?? '', pagesCaptured: input.pages?.length ?? 1, ...(input.viewport ? { viewport: input.viewport } : {}), ...(input.colorScheme ? { colorScheme: input.colorScheme } : {}) },
    identity: { openGraph: structured?.openGraph ?? {}, structuredData: structured ? jsonLdSummary(structured.jsonLd) : [] },
    brand: {
      logoCandidates, icons, colors,
      paletteSummary: { basis: 'inferred', ...(bg?.hex ? { background: bg.hex } : {}), ...(fg?.hex ? { text: fg.hex } : {}), note: 'Most frequently sampled opaque background and text colors. Not a confirmed brand palette.' },
      typography
    },
    content: { headlines, sections, counts: { blocks: visible.length, words: visible.reduce((n, c) => n + words(c.text), 0), hidden: copy.filter(c => c.hidden).length, consentCandidates: copy.filter(c => c.consentCandidate).length } },
    navigation: { internal, external, social, contact: { emails: [...emails], phones: [...phones] } },
    design: buildDesign({ styles, fonts, tokens, copy, resources }),
    media, pages: input.pages ?? [],
    coverage: {
      status: report.status, resources: resources.length, findings: findings.length, requestsObserved: report.requests.length, requestsBlocked: blocked,
      warnings: report.entries.map(e => ({ code: e.code, message: e.message })), unsupported: report.unsupported,
      caveat: report.status === 'success' ? 'Success means the capture finished within its declared scope and limits, not that the whole website was covered.' : 'Partial/failed: some requested items were not captured. See warnings and blocked requests.'
    },
    files: { viewer: 'index.html', manifest: 'manifest.json', report: 'report.json', brief: 'brief.md', plainText: 'copy/text-flat.txt', tokens: 'design-tokens.json', tokensCss: 'tokens.css' },
    rights: RIGHTS
  });
}

const list = (items: string[]) => items.length ? items.map(i => `- ${i}`).join('\n') : '_none observed_';
export function buildBrief(p: SiteProfileRecord): string {
  const colors = p.brand.colors.slice(0, 8).map(c => `\`${c.hex ?? c.css}\`${c.alpha < 1 ? ` (alpha ${c.alpha})` : ''} — text ${c.asText}×, background ${c.asBackground}×`);
  const type = p.brand.typography.slice(0, 4).map(t => `**${t.family}** — ${t.uses} samples; e.g. ${t.styles.slice(0, 3).map(s => `${s.fontSize}/${s.fontWeight}`).join(', ')}`);
  const heads = p.content.headlines.slice(0, 25).map(h => `${'  '.repeat(Math.max(0, h.level - 1))}- H${h.level}: ${h.text}`);
  return `# Website brief — ${p.site.title || p.site.host}

> Generated from an observed capture of ${p.site.url} on ${p.site.capturedAt}. Status: **${p.site.status}**. ${p.coverage.caveat}
> Facts are observed unless marked *inferred*. Rights: ${p.rights}

## Positioning
${p.site.description || '_No meta description observed._'}

## Headlines (page order)
${heads.length ? heads.join('\n') : '_none observed_'}

## Navigation
Internal links: ${p.navigation.internal.length} · external: ${p.navigation.external.length} · social (*inferred*): ${p.navigation.social.length}
${list(p.navigation.internal.slice(0, 25).map(l => `${l.text || '(no text)'} → ${l.url}`))}

## Contact points
Emails: ${p.navigation.contact.emails.join(', ') || 'none'} · Phones: ${p.navigation.contact.phones.join(', ') || 'none'}
Social profiles (*inferred* from link domains): ${p.navigation.social.map(s => `${s.network} ${s.url}`).join('; ') || 'none'}

## Brand
Palette (observed, ranked):
${list(colors)}

Typography:
${list(type)}

Logo candidates (*inferred*): ${p.brand.logoCandidates.length ? p.brand.logoCandidates.map(l => `${l.localPath ?? l.url} (confidence ${l.confidence}: ${l.evidence.join('; ')})`).join('; ') : 'none'}

## Design system (inferred from observed styles)
${designBrief(p)}

## Assets
${p.media.filter(m => m.kind !== 'font').length} images/SVG/screenshots and ${p.media.filter(m => m.kind === 'font').length} font files are stored under \`media/\`. Open \`index.html\` for the visual control center or \`site-profile.json\` for the machine-readable version of everything above.

## Coverage — read before relying on this
${p.coverage.requestsBlocked.length} request(s) were blocked or failed; ${p.coverage.warnings.length} warning(s). Not supported: ${p.coverage.unsupported.join(', ') || 'n/a'}.
${list(p.coverage.warnings.slice(0, 15).map(w => `${w.code}: ${w.message}`))}
`;
}

function designBrief(p: SiteProfileRecord): string {
  const d = p.design;
  const palette = d.palette.slice(0, 8).map(c => `\`${c.hex}\` — ${(c.share * 100).toFixed(0)}% share${c.roles.length ? ` (inferred: ${c.roles.join(', ')})` : ''}`);
  const scale = d.typeScale.slice(0, 8).map(t => `${t.tag} · ${t.family} ${t.fontSize}/${t.fontWeight}, line ${t.lineHeight}${t.letterSpacing !== 'normal' ? `, tracking ${t.letterSpacing}` : ''}${t.textTransform !== 'none' ? `, ${t.textTransform}` : ''} (${t.occurrences}×)`);
  const weak = d.contrast.filter(c => !c.aa).slice(0, 3).map(c => `${c.foreground} on ${c.background} = ${c.ratio}:1`);
  return `Accent: ${d.accent.note}
Palette:
${list(palette)}

Type scale (largest first):
${list(scale)}

Shape: radii ${d.shape.radii.map(r => r.value).slice(0, 4).join(', ') || 'none observed'}; shadows ${d.shape.shadows.length ? d.shape.shadows.length + ' distinct' : 'none observed'}.
Contrast pairs below WCAG AA (4.5:1): ${weak.length ? weak.join('; ') : 'none among observed pairs'}.
Site-declared CSS tokens: ${d.tokens.filter(t => t.tokenType === 'custom-property').length} custom properties, ${d.tokens.filter(t => t.tokenType === 'breakpoint').length} width breakpoints. Machine-readable: \`design-tokens.json\`, \`tokens.css\`.`;
}
