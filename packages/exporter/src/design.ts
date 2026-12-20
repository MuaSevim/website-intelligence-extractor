import type { FindingRecord, ResourceRecord, SiteProfileRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';

type Style = Extract<FindingRecord, { kind: 'style' }>;
type Design = SiteProfileRecord['design'];

/** Parses the computed-style color forms Chromium returns (rgb/rgba). */
export function parseColor(css: string): { hex?: string; alpha: number } {
  const match = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(css.trim());
  if (!match) return { alpha: 1 };
  const [r, g, b] = [match[1], match[2], match[3]].map(v => Math.min(255, Number(v))) as [number, number, number];
  let alpha = 1;
  if (match[4] !== undefined) alpha = match[4].endsWith('%') ? Number.parseFloat(match[4]) / 100 : Number.parseFloat(match[4]);
  if (!Number.isFinite(alpha)) alpha = 1;
  return { hex: '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join(''), alpha: Math.max(0, Math.min(1, alpha)) };
}

const toRgb = (hex: string): [number, number, number] => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
export function luminance([r, g, b]: [number, number, number]): number {
  const [lr, lg, lb] = [r, g, b].map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}
export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
export function toHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255] as [number, number, number];
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, Number(l.toFixed(3))];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === rn ? ((gn - bn) / d) % 6 : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [Math.round(((h * 60) + 360) % 360), Number(s.toFixed(3)), Number(l.toFixed(3))];
}
const distance = (a: [number, number, number], b: [number, number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const BROWSER_LINK_COLORS = new Set(['#0000ee', '#551a8b', '#0000ff']);
const firstFamily = (stack: string) => (stack.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');
const px = (value: string) => { const n = Number.parseFloat(value); return Number.isFinite(n) ? n : 0; };

export function buildDesign(input: { styles: Style[]; fonts: Extract<FindingRecord, { kind: 'font' }>[]; tokens: Extract<FindingRecord, { kind: 'design-token' }>[]; copy: Extract<FindingRecord, { kind: 'copy' }>[]; resources: ResourceRecord[] }): Design {
  const { styles, fonts, tokens, copy, resources } = input;
  const byId = new Map(resources.map(r => [r.id, r]));

  // ---- Palette: area-weighted for surfaces, ink-weighted for text, near-duplicates merged.
  interface Cluster { rgb: [number, number, number]; surface: number; text: number; asText: number; asBackground: number; merged: number }
  const clusters: Cluster[] = [];
  const place = (hex: string, field: 'surface' | 'text', weight: number, count: number) => {
    const rgb = toRgb(hex); let target = clusters.find(c => distance(c.rgb, rgb) <= 8);
    if (!target) { target = { rgb, surface: 0, text: 0, asText: 0, asBackground: 0, merged: 0 }; clusters.push(target); } else if (target.rgb.join() !== rgb.join()) target.merged++;
    target[field] += weight; if (field === 'surface') target.asBackground += count; else target.asText += count;
  };
  const textStyles = styles.filter(s => s.hasText !== false);
  for (const s of styles) {
    const occ = s.occurrences ?? 1; const bg = parseColor(s.backgroundColor);
    if (bg.hex && bg.alpha >= 0.95) place(bg.hex, 'surface', s.area && s.area > 0 ? s.area : occ, occ);
  }
  for (const s of textStyles) {
    const occ = s.occurrences ?? 1; const fg = parseColor(s.color);
    if (fg.hex && fg.alpha >= 0.5) place(fg.hex, 'text', occ * (px(s.fontSize) || 16), occ);
  }
  const totalSurface = clusters.reduce((n, c) => n + c.surface, 0) || 1; const totalText = clusters.reduce((n, c) => n + c.text, 0) || 1;
  const ranked = clusters.map(c => {
    const surfaceShare = c.surface / totalSurface, textShare = c.text / totalText;
    const hex = '#' + c.rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    return { hex, rgb: c.rgb, hsl: toHsl(c.rgb), share: Number(((surfaceShare + textShare) / 2).toFixed(4)), surfaceShare: Number(surfaceShare.toFixed(4)), textShare: Number(textShare.toFixed(4)), asText: c.asText, asBackground: c.asBackground, roles: [] as Array<'canvas' | 'text' | 'surface' | 'accent' | 'muted'>, basis: 'inferred' as const, merged: c.merged };
  }).sort((a, b) => b.share - a.share).slice(0, 16);
  const canvas = [...ranked].sort((a, b) => b.surfaceShare - a.surfaceShare)[0];
  const text = [...ranked].filter(c => c !== canvas || c.textShare > 0.3).sort((a, b) => b.textShare - a.textShare)[0];
  if (canvas) canvas.roles.push('canvas');
  if (text && text.textShare > 0) text.roles.push('text');
  const surface = ranked.filter(c => c !== canvas && c !== text && c.surfaceShare >= 0.04).sort((a, b) => b.surfaceShare - a.surfaceShare)[0];
  if (surface) surface.roles.push('surface');
  const accent = ranked.filter(c => c !== canvas && c !== text && c.hsl[1] >= 0.4 && c.hsl[2] >= 0.12 && c.hsl[2] <= 0.92 && !BROWSER_LINK_COLORS.has(c.hex)).sort((a, b) => b.share - a.share)[0];
  if (accent) accent.roles.push('accent');
  if (canvas) {
    const textContrast = text ? contrastRatio(text.rgb, canvas.rgb) : Infinity;
    const muted = ranked.filter(c => !c.roles.length && c.textShare > 0 && !BROWSER_LINK_COLORS.has(c.hex) && contrastRatio(c.rgb, canvas.rgb) >= 3 && contrastRatio(c.rgb, canvas.rgb) < textContrast).sort((a, b) => b.textShare - a.textShare)[0];
    if (muted) muted.roles.push('muted');
  }

  // ---- Contrast of text/background pairs that actually co-occur on the page (transparent backgrounds fall back to the canvas).
  const pairs = new Map<string, { foreground: string; background: string; occurrences: number }>();
  for (const s of textStyles) {
    const fg = parseColor(s.color); const bg = parseColor(s.backdrop ?? s.backgroundColor);
    const bgHex = bg.hex && bg.alpha >= 0.95 ? bg.hex : canvas?.hex; if (!fg.hex || fg.alpha < 0.5 || !bgHex) continue;
    const key = `${fg.hex}|${bgHex}`; const e = pairs.get(key) ?? { foreground: fg.hex, background: bgHex, occurrences: 0 }; e.occurrences += s.occurrences ?? 1; pairs.set(key, e);
  }
  const contrast = [...pairs.values()].sort((a, b) => b.occurrences - a.occurrences).slice(0, 12).map(p => {
    const ratio = Number(contrastRatio(toRgb(p.foreground), toRgb(p.background)).toFixed(2));
    return { ...p, ratio, aa: ratio >= 4.5, aaLarge: ratio >= 3, aaa: ratio >= 7 };
  });

  // ---- Type scale: one row per distinct text style, roles from the element, sample from the page's own copy.
  const sampleFor = (tag: string) => {
    const line = copy.find(c => c.tag === tag && !c.hidden && !c.consentCandidate && c.text.length > 2)?.text.split('\n')[0]?.trim();
    if (!line || line.length <= 90) return line;
    const cut = line.slice(0, 90); return cut.slice(0, Math.max(30, cut.lastIndexOf(' '))) + '…';
  };
  // Styles that differ only by element or line-height are one visual style: merge them and keep the most meaningful element (heading > button/link > paragraph > other).
  const roleOfTag = (tag: string) => /^h[1-6]$/.test(tag) ? 'heading' as const : /^(a|button|label|input|select|summary|nav)$/.test(tag) ? 'interface' as const : 'text' as const;
  const priority = (tag: string) => /^h[1-6]$/.test(tag) ? 3 : /^(button|a)$/.test(tag) ? 2 : tag === 'p' ? 1 : 0;
  const groups = new Map<string, { best: Style; weight: number; occurrences: number }>();
  for (const s of textStyles) {
    const family = firstFamily(s.fontFamily); if (!family) continue;
    const key = [family, s.fontSize, s.fontWeight, s.letterSpacing ?? 'normal', s.textTransform ?? 'none'].join('|'); const occ = s.occurrences ?? 1;
    const g = groups.get(key);
    if (!g) groups.set(key, { best: s, weight: priority(s.tag ?? 'div'), occurrences: occ });
    else { g.occurrences += occ; if (priority(s.tag ?? 'div') > g.weight) { g.best = s; g.weight = priority(s.tag ?? 'div'); } }
  }
  const scale = new Map<string, Design['typeScale'][number]>();
  for (const [key, g] of groups) {
    const s = g.best; const tag = s.tag ?? 'div'; const sample = sampleFor(tag);
    scale.set(key, { role: roleOfTag(tag), tag, family: firstFamily(s.fontFamily), fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing ?? 'normal', textTransform: s.textTransform ?? 'none', occurrences: g.occurrences, ...(sample ? { sample } : {}) });
  }
  const typeScale = [...scale.values()].sort((a, b) => px(b.fontSize) - px(a.fontSize) || b.occurrences - a.occurrences).slice(0, 30);

  // ---- Fonts that were actually stored and can be shown.
  const fontFaces = fonts.flatMap(f => {
    const r = f.resourceId ? byId.get(f.resourceId) : undefined; if (!r) return [];
    const format = (/\.(woff2|woff|ttf|otf)$/.exec(r.localPath)?.[1]) ?? 'unknown';
    return [{ family: f.family.replace(/^["']|["']$/g, ''), weight: f.weight, style: f.style, localPath: r.localPath, format }];
  });

  // ---- Shape and depth.
  const tally = (values: (string | undefined)[], weights: number[]) => { const m = new Map<string, number>(); values.forEach((v, i) => { if (v) m.set(v, (m.get(v) ?? 0) + weights[i]!); }); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([value, occurrences]) => ({ value, occurrences })); };
  const weights = styles.map(s => s.occurrences ?? 1);
  const shape = { radii: tally(styles.map(s => s.borderRadius), weights), shadows: tally(styles.map(s => s.boxShadow), weights) };

  // ---- The site's own tokens; :root-scoped ones first.
  const seen = new Set<string>();
  const tokenList = tokens.map(t => ({ name: t.name, value: t.value, tokenType: t.tokenType, ...(t.scope ? { scope: t.scope } : {}), source: redactUrl(t.source) }))
    .filter(t => { const k = `${t.tokenType}|${t.scope ?? ''}|${t.name}|${t.value}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => Number(/^(:root|html|body)$/.test(a.scope ?? '')) < Number(/^(:root|html|body)$/.test(b.scope ?? '')) ? 1 : -1).slice(0, 300);

  return {
    note: 'Derived from observed computed styles. Palette shares weight backgrounds by on-screen area and text by size and frequency; roles (canvas, text, surface, accent, muted) are inferred heuristics, not the owner\'s brand definitions.',
    palette: ranked, contrast, typeScale, fontFaces, shape, tokens: tokenList,
    accent: accent ? { detected: true, note: 'Most prominent saturated color outside the canvas and text colors (inferred).' } : { detected: false, note: 'No saturated accent color was sampled; the site looks monochrome or neutral. Default browser link blue is ignored.' }
  };
}

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

/** W3C Design Tokens Community Group format plus a plain CSS custom-property sheet, both derived from the profile. */
export function buildTokenFiles(profile: SiteProfileRecord): { json: string; css: string } {
  const d = profile.design; const color: Record<string, unknown> = {}; const used = new Map<string, number>();
  const colorNames = d.palette.map((c, i) => { const base = c.roles[0] ?? `color-${i + 1}`; const n = (used.get(base) ?? 0) + 1; used.set(base, n); return n === 1 ? base : `${base}-${n}`; });
  for (const [i, c] of d.palette.entries()) color[colorNames[i]!] = { $value: c.hex, $type: 'color', $description: `${(c.share * 100).toFixed(1)}% share (inferred${c.roles.length ? ': ' + c.roles.join(', ') : ''})` };
  const families = [...new Set(d.typeScale.map(t => t.family))];
  const font: Record<string, unknown> = {}; families.forEach((f, i) => { font[i === 0 ? 'primary' : `family-${i + 1}`] = { $value: f, $type: 'fontFamily' }; });
  const size: Record<string, unknown> = {}; const sizes = [...new Set(d.typeScale.map(t => t.fontSize))].sort((a, b) => px(a) - px(b)); sizes.forEach((v, i) => { size[`step-${i + 1}`] = { $value: `${Number(px(v).toFixed(2))}px`, $type: 'dimension' }; });
  const radius: Record<string, unknown> = {}; d.shape.radii.forEach((r, i) => { radius[`r-${i + 1}`] = { $value: r.value, $type: 'dimension', $description: `${r.occurrences} elements` }; });
  const shadow: Record<string, unknown> = {}; d.shape.shadows.forEach((s, i) => { shadow[`s-${i + 1}`] = { $value: s.value, $type: 'shadow', $description: `${s.occurrences} elements (raw computed value)` }; });
  const breakpoint: Record<string, unknown> = {}; for (const t of d.tokens.filter(t => t.tokenType === 'breakpoint')) breakpoint[`${t.name}-${t.value}`] = { $value: t.value, $type: 'dimension' };
  const json = JSON.stringify({
    $description: `Design tokens inferred from ${profile.site.url} on ${profile.site.capturedAt}. Values are observed; names and roles are heuristics. ${profile.rights}`,
    color, font: { family: font, size }, radius, shadow, breakpoint,
    'site-custom-properties': Object.fromEntries(d.tokens.filter(t => t.tokenType === 'custom-property' && /^(:root|html|body)$/.test(t.scope ?? '')).slice(0, 200).map(t => [t.name.replace(/^--/, ''), { $value: t.value, $description: `declared in ${t.scope}` }]))
  }, null, 2);
  const lines = [`/* Design tokens inferred from ${profile.site.url} (${profile.site.capturedAt}).`, ` * Observed values, heuristic names. Fonts, logos and imagery belong to their owners: obtain a licence before use. */`, ':root {'];
  for (const [i, c] of d.palette.entries()) lines.push(`  --${slug(colorNames[i]!).startsWith('color-') ? '' : 'color-'}${slug(colorNames[i]!)}: ${c.hex};`);
  families.forEach((f, i) => lines.push(`  --font-${i === 0 ? 'primary' : i + 1}: ${/^[\w-]+$/.test(f) ? f : `"${f.replace(/"/g, '')}"`}, system-ui, sans-serif;`));
  sizes.forEach((v, i) => lines.push(`  --text-${i + 1}: ${Number(px(v).toFixed(2))}px;`));
  d.shape.radii.forEach((r, i) => lines.push(`  --radius-${i + 1}: ${r.value.replace(/[^\w\s.%-]/g, '')};`));
  lines.push('}');
  return { json, css: lines.join('\n') + '\n' };
}
