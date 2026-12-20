import type { Page } from 'playwright';
import type { FindingRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
export async function inspect(page: Page, maxNodes: number): Promise<{ findings: FindingRecord[]; truncated: boolean; undecodedImages: number }> {
  const snapshot = await page.evaluate((limit) => {
    const walkers = [document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT)];
    const copy: { text: string; tag: string; selector: string; hidden: boolean; region: string; consentCandidate: boolean }[] = [];
    const images: { url: string; alt: string; role: 'image' | 'background'; selector: string; context: string; width: number; height: number }[] = [];
    let count = 0; let undecodedImages = 0;
    while (count < limit && walkers.length) {
      const node = walkers.at(-1)!.nextNode(); if (!node) { walkers.pop(); continue; }
      count++; const el = node as HTMLElement; const tag = el.tagName.toLowerCase();
      if (el.shadowRoot) walkers.push(document.createTreeWalker(el.shadowRoot, NodeFilter.SHOW_ELEMENT));
      const style = getComputedStyle(el);
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
      const selector = `${tag}:observation(${count})`;
      if (/^(h[1-6]|p|a|button|footer)$/.test(tag)) {
        const text = (visible ? el.innerText : el.textContent)?.trim().slice(0, 4000);
        const region = el.closest('header,nav,main,section,article,aside,footer,[role="dialog"]');
        const consentCandidate = !!el.closest('[id*="consent"],[class*="consent"],[id*="cookie"],[class*="cookie"]');
        if (text && !(tag === 'footer' && el.querySelector('p,a'))) copy.push({ text, tag, selector, hidden: !visible, region: region?.localName ?? 'body', consentCandidate });
      }
      if (!visible) continue;
      if (el instanceof HTMLImageElement && el.currentSrc) {
        images.push({ url: el.currentSrc, alt: el.alt.slice(0, 1000), role: 'image', selector, context: el.closest('header,footer,nav')?.localName ?? '', width: el.naturalWidth, height: el.naturalHeight });
        if (!el.complete || el.naturalWidth === 0) undecodedImages++;
      }
      for (const match of style.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g)) if (match[1]) images.push({ url: new URL(match[1], document.baseURI).href, alt: '', role: 'background', selector, context: '', width: 0, height: 0 });
    }
    return { copy, images, undecodedImages, title: document.title.slice(0, 1000), description: document.querySelector('meta[name="description"]')?.getAttribute('content')?.slice(0, 4000) ?? '', truncated: count === limit && walkers.length > 0 };
  }, maxNodes);
  const pageUrl = redactUrl(page.url()); const findings: FindingRecord[] = [];
  for (const item of snapshot.copy) findings.push({ id: `finding_${findings.length}`, kind: 'copy', text: item.text, tag: item.tag, hidden: item.hidden, region: item.region, consentCandidate: item.consentCandidate, ...(/^h[1-6]$/.test(item.tag) ? { headingLevel: Number(item.tag[1]) } : {}), usages: [{ pageUrl, selector: item.selector, discovery: 'dom' }] });
  for (const item of snapshot.images) {
    const evidence: string[] = [];
    if (/logo|brand/i.test(item.alt)) evidence.push('alt text contains logo/brand');
    if (/logo|brand/i.test(new URL(item.url).pathname)) evidence.push('asset path contains logo/brand');
    if (['header', 'footer', 'nav'].includes(item.context)) evidence.push(`observed in ${item.context}`);
    findings.push({ id: `finding_${findings.length}`, kind: 'image', url: redactUrl(item.url), alt: item.alt, role: item.role, width: item.width, height: item.height, ...(evidence.length >= 2 ? { roleHints: [{ role: 'logo-candidate', confidence: Math.min(0.9, 0.35 + evidence.length * 0.18), evidence }] } : {}), usages: [{ pageUrl, selector: item.selector, discovery: item.role === 'background' ? 'computed-style' : 'dom' }] });
  }
  findings.push({ id: `finding_${findings.length}`, kind: 'metadata', title: snapshot.title, description: snapshot.description, usages: [{ pageUrl, discovery: 'metadata' }] });
  return { findings, truncated: snapshot.truncated, undecodedImages: snapshot.undecodedImages };
}
