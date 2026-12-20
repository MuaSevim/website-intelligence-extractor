import type { Page } from 'playwright';
import type { FindingRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';

export async function inspectDetails(page: Page, limit: number) {
  const data = await page.evaluate(max => {
    const references: { url: string; role: 'image' | 'background' | 'responsive' | 'pseudo' | 'icon' | 'open-graph'; selector: string }[] = [];
    type Sample = { backdrop: string; color: string; backgroundColor: string; fontFamily: string; fontSize: string; fontWeight: string; lineHeight: string; tag: string; hasText: boolean; letterSpacing: string; textTransform: string; borderRadius: string; boxShadow: string; selector: string; occurrences: number; area: number };
    const styleMap = new Map<string, Sample>();
    const viewportArea = Math.max(1, innerWidth * innerHeight);
    const links: { url: string; text: string }[] = [];
    const svgs: { markup: string; hints: string[] }[] = []; let truncated = false;
    const homeHref = new Set([location.origin + '/', '/', './', location.href.split('#')[0]!]);
    const siteWord = location.hostname.replace(/^www\./, '').split('.')[0] ?? '';
    function add(value: string | null, role: typeof references[number]['role'], selector: string) {
      if (!value) return;
      if (references.length >= 100) { truncated = true; return; }
      try { references.push({ url: new URL(value, document.baseURI).href, role, selector }); } catch { /* Invalid references cannot be fetched. */ }
    }
    function srcset(value: string, selector: string) {
      // The alpha supports HTTP(S) candidates; data/blob srcset variants are declared unsupported.
      if (/data:|blob:/i.test(value)) { truncated = true; return; }
      for (const candidate of value.split(',').slice(0, 20)) add(candidate.trim().split(/\s+/)[0] ?? null, 'responsive', selector);
    }
    const walkers = [document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT)];
    let count = 0;
    while (count++ < max && walkers.length) {
      const node = walkers.at(-1)!.nextNode(); if (!node) { walkers.pop(); continue; }
      const el = node as Element; const selector = `${el.localName}:observation(${count})`;
      if (el.shadowRoot) walkers.push(document.createTreeWalker(el.shadowRoot, NodeFilter.SHOW_ELEMENT));
      if (el instanceof HTMLImageElement) { add(el.currentSrc || el.src, 'image', selector); srcset(el.srcset, selector); }
      if (el instanceof HTMLSourceElement) { srcset(el.srcset, selector); }
      if (el instanceof HTMLLinkElement && /(?:^|\s)(?:icon|apple-touch-icon)(?:\s|$)/.test(el.rel)) add(el.href, 'icon', selector);
      if (el instanceof HTMLMetaElement && el.getAttribute('property') === 'og:image') add(el.content, 'open-graph', selector);
      if (el instanceof HTMLAnchorElement && links.length < 200) links.push({ url: el.href, text: el.textContent?.trim().slice(0, 1000) ?? '' });
      if (el instanceof SVGSVGElement && svgs.length < 50) {
        const clone = el.cloneNode(true) as SVGSVGElement; clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const root = el.getRootNode() as Document | ShadowRoot;
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const queue = Array.from(clone.querySelectorAll('use')).map(use => use.getAttribute('href') ?? use.getAttribute('xlink:href') ?? '');
        const seenRefs = new Set<string>();
        for (let index = 0; index < queue.length && index < 100; index++) {
          const href = queue[index]!; if (!href.startsWith('#') || seenRefs.has(href)) continue; seenRefs.add(href);
          if (clone.querySelector(`[id="${CSS.escape(href.slice(1))}"]`)) continue;
          const target = root.getElementById(href.slice(1));
          if (target) { const item = target.cloneNode(true) as Element; defs.appendChild(item); for (const use of item.querySelectorAll('use')) queue.push(use.getAttribute('href') ?? use.getAttribute('xlink:href') ?? ''); }
        }
        if (defs.childNodes.length) clone.appendChild(defs);
        const hints: string[] = [];
        const where = el.closest('header,nav,footer'); if (where) hints.push(`observed in ${where.localName}`);
        const anchor = el.closest('a'); if (anchor && homeHref.has(anchor.getAttribute('href') ?? anchor.href)) hints.push('inside a link to the home page');
        const label = `${el.getAttribute('aria-label') ?? ''} ${el.querySelector('title')?.textContent ?? ''} ${anchor?.getAttribute('aria-label') ?? ''} ${anchor?.title ?? ''}`;
        if (/logo|brand/i.test(label) || (siteWord.length > 2 && label.toLowerCase().includes(siteWord.toLowerCase()))) hints.push('label mentions logo, brand or the site name');
        if (/logo|brand/i.test(`${String(el.getAttribute('class') ?? '')} ${el.id} ${anchor?.className && typeof anchor.className === 'string' ? anchor.className : ''}`)) hints.push('class or id mentions logo/brand');
        if (clone.outerHTML.length <= 64000) svgs.push({ markup: clone.outerHTML, hints }); else truncated = true;
      }
      if (!(el instanceof HTMLElement) || !el.getClientRects().length) continue;
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(el, pseudo);
        for (const value of [style.backgroundImage, style.maskImage, style.content]) for (const match of value.matchAll(/url\(["']?(.*?)["']?\)/g)) add(match[1] ?? null, pseudo ? 'pseudo' : 'background', selector);
        if (!pseudo) {
          const hasText = Array.from(el.childNodes).some(n => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
          // Effective background behind this text: nearest ancestor with an (almost) opaque background color. Needed for honest contrast ratios.
          let backdrop = '';
          if (hasText) for (let node: Element | null = el, depth = 0; node && depth < 14; node = node.parentElement, depth++) {
            const value = getComputedStyle(node).backgroundColor; const parts = /rgba?\(([^)]+)\)/.exec(value)?.[1]?.split(/[\s,/]+/).filter(Boolean);
            if (parts && (parts[3] === undefined || Number.parseFloat(parts[3]) >= 0.95)) { backdrop = value; break; }
          }
          const sample = { backdrop, color: style.color, backgroundColor: style.backgroundColor, fontFamily: style.fontFamily, fontSize: style.fontSize, fontWeight: style.fontWeight, lineHeight: style.lineHeight, tag: el.localName, hasText, letterSpacing: style.letterSpacing, textTransform: style.textTransform, borderRadius: style.borderRadius, boxShadow: style.boxShadow };
          // Aggregate instead of dropping repeats: how often and how much screen a style covers is what makes a palette or type scale meaningful.
          const key = JSON.stringify(hasText ? sample : { ...sample, backdrop: '', color: '', fontFamily: '', fontSize: '', fontWeight: '', lineHeight: '', letterSpacing: '', textTransform: '' });
          const rect = el.getBoundingClientRect(); const area = Math.min(Math.max(0, rect.width) * Math.max(0, rect.height), viewportArea * 4);
          const existing = styleMap.get(key);
          if (existing) { existing.occurrences++; existing.area += area; } else if (styleMap.size < 1500) styleMap.set(key, { ...sample, selector, occurrences: 1, area });
        }
      }
    }
    const openGraph: Record<string, string> = {};
    for (const el of Array.from(document.querySelectorAll('meta[property^="og:"]')).slice(0, 50)) openGraph[el.getAttribute('property')!] = (el.getAttribute('content') ?? '').slice(0, 2000);
    const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).slice(0, 10).map(el => (el.textContent ?? '').slice(0, 20000));
    const fontFailures = Array.from(document.fonts).filter(font => font.status !== 'loaded').map(font => font.family);
    const styles = [...styleMap.values()].sort((a, b) => b.occurrences - a.occurrences).slice(0, 400).map(sample => ({ ...sample, area: Math.round(sample.area) }));
    return { references, styles, links, svgs, openGraph, jsonLd, truncated, fontFailures };
  }, limit);
  const pageUrl = redactUrl(page.url()); const findings: FindingRecord[] = [];
  const usage = (discovery: 'dom' | 'computed-style' | 'metadata', selector?: string) => [{ pageUrl, discovery, ...(selector ? { selector } : {}) }];
  for (const style of data.styles) {
    const { selector, borderRadius, boxShadow, backdrop, ...values } = style;
    findings.push({ id: '', kind: 'style', ...values, ...(backdrop ? { backdrop } : {}), ...(borderRadius && !/^0(px)?( 0(px)?)*$/.test(borderRadius) ? { borderRadius } : {}), ...(boxShadow && boxShadow !== 'none' ? { boxShadow: boxShadow.slice(0, 300) } : {}), usages: usage('computed-style', selector) });
  }
  for (const link of data.links) findings.push({ id: '', kind: 'link', url: redactUrl(link.url), text: link.text, usages: usage('dom') });
  // Store JSON-LD as inert JSON text, with URL query/credential redaction; never execute it.
  function redactJson(value: unknown, depth = 0): unknown {
    if (depth > 20) return '[depth limit]';
    if (typeof value === 'string') return /^https?:/i.test(value) ? redactUrl(value) : value;
    if (Array.isArray(value)) return value.map(v => redactJson(v, depth + 1));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactJson(v, depth + 1)]));
    return value;
  }
  const jsonLd: string[] = []; let invalidJsonLd = false;
  for (const text of data.jsonLd) { try { jsonLd.push(JSON.stringify(redactJson(JSON.parse(text)))); } catch { invalidJsonLd = true; } }
  findings.push({ id: '', kind: 'structured-metadata', openGraph: Object.fromEntries(Object.entries(data.openGraph).map(([k, v]) => [k, /^https?:/.test(v) ? redactUrl(v) : v])), jsonLd, usages: usage('metadata') });
  return { ...data, findings, invalidJsonLd };
}
