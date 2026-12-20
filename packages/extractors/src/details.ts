import type { Page } from 'playwright';
import type { FindingRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';

export async function inspectDetails(page: Page, limit: number) {
  const data = await page.evaluate(max => {
    const references: { url: string; role: 'image' | 'background' | 'responsive' | 'pseudo' | 'icon' | 'open-graph'; selector: string }[] = [];
    const styles: { color: string; backgroundColor: string; fontFamily: string; fontSize: string; fontWeight: string; lineHeight: string; selector: string }[] = [];
    const links: { url: string; text: string }[] = [];
    const svgs: string[] = []; const seen = new Set<string>(); let truncated = false;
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
        if (clone.outerHTML.length <= 64000) svgs.push(clone.outerHTML); else truncated = true;
      }
      if (!(el instanceof HTMLElement) || !el.getClientRects().length) continue;
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(el, pseudo);
        for (const value of [style.backgroundImage, style.maskImage, style.content]) for (const match of value.matchAll(/url\(["']?(.*?)["']?\)/g)) add(match[1] ?? null, pseudo ? 'pseudo' : 'background', selector);
        if (!pseudo && styles.length < 200) {
          const sample = { color: style.color, backgroundColor: style.backgroundColor, fontFamily: style.fontFamily, fontSize: style.fontSize, fontWeight: style.fontWeight, lineHeight: style.lineHeight };
          const key = JSON.stringify(sample); if (!seen.has(key)) { seen.add(key); styles.push({ ...sample, selector }); }
        }
      }
    }
    const openGraph: Record<string, string> = {};
    for (const el of Array.from(document.querySelectorAll('meta[property^="og:"]')).slice(0, 50)) openGraph[el.getAttribute('property')!] = (el.getAttribute('content') ?? '').slice(0, 2000);
    const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).slice(0, 10).map(el => (el.textContent ?? '').slice(0, 20000));
    const fontFailures = Array.from(document.fonts).filter(font => font.status !== 'loaded').map(font => font.family);
    return { references, styles, links, svgs, openGraph, jsonLd, truncated, fontFailures };
  }, limit);
  const pageUrl = redactUrl(page.url()); const findings: FindingRecord[] = [];
  const usage = (discovery: 'dom' | 'computed-style' | 'metadata', selector?: string) => [{ pageUrl, discovery, ...(selector ? { selector } : {}) }];
  for (const style of data.styles) { const { selector, ...values } = style; findings.push({ id: '', kind: 'style', ...values, usages: usage('computed-style', selector) }); }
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
