import type { Page } from 'playwright';
import type { FindingRecord } from '../../core/src/schemas.js';
import { redactUrl } from '../../core/src/policy.js';
export async function inspect(page: Page, maxNodes: number): Promise<{ findings: FindingRecord[]; truncated: boolean; undecodedImages: number }> {
  const snapshot = await page.evaluate((limit) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    const copy: { text: string; tag: string; selector: string }[] = [];
    const images: { url: string; alt: string; role: 'image' | 'background'; selector: string }[] = [];
    let count = 0; let node: Node | null; let undecodedImages = 0;
    while (count < limit && (node = walker.nextNode())) {
      count++; const el = node as HTMLElement; const tag = el.tagName.toLowerCase();
      const style = getComputedStyle(el);
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
      const selector = `${tag}:observation(${count})`;
      if (!visible) continue;
      if (/^(h[1-6]|p|a|button|footer)$/.test(tag)) {
        const text = el.innerText?.trim().slice(0, 4000);
        if (text) copy.push({ text, tag, selector });
      }
      if (el instanceof HTMLImageElement && el.currentSrc) {
        images.push({ url: el.currentSrc, alt: el.alt.slice(0, 1000), role: 'image', selector });
        if (!el.complete || el.naturalWidth === 0) undecodedImages++;
      }
      for (const match of style.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g)) if (match[1]) images.push({ url: new URL(match[1], document.baseURI).href, alt: '', role: 'background', selector });
    }
    return { copy, images, undecodedImages, title: document.title.slice(0, 1000), description: document.querySelector('meta[name="description"]')?.getAttribute('content')?.slice(0, 4000) ?? '', truncated: count === limit && walker.nextNode() !== null };
  }, maxNodes);
  const pageUrl = redactUrl(page.url()); const findings: FindingRecord[] = [];
  for (const item of snapshot.copy) findings.push({ id: `finding_${findings.length}`, kind: 'copy', text: item.text, tag: item.tag, ...(/^h[1-6]$/.test(item.tag) ? { headingLevel: Number(item.tag[1]) } : {}), usages: [{ pageUrl, selector: item.selector, discovery: 'dom' }] });
  for (const item of snapshot.images) findings.push({ id: `finding_${findings.length}`, kind: 'image', url: redactUrl(item.url), alt: item.alt, role: item.role, usages: [{ pageUrl, selector: item.selector, discovery: item.role === 'background' ? 'computed-style' : 'dom' }] });
  findings.push({ id: `finding_${findings.length}`, kind: 'metadata', title: snapshot.title, description: snapshot.description, usages: [{ pageUrl, discovery: 'metadata' }] });
  return { findings, truncated: snapshot.truncated, undecodedImages: snapshot.undecodedImages };
}
