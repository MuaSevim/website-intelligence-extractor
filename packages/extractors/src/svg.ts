import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

const tags = new Set(['svg', 'g', 'defs', 'symbol', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'title', 'desc']);
const attributes = new Set(['id', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'transform', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'clip-path', 'preserveAspectRatio']);
/** Rebuild a passive, deliberately limited SVG subset; never retain active originals. */
export function sanitizeSvg(input: string, external: ReadonlyMap<string, string> = new Map()): { bytes: Buffer; changed: boolean } {
  if (Buffer.byteLength(input) > 1000000 || /<!DOCTYPE|<!ENTITY/i.test(input)) throw new Error('SVG size/DTD policy');
  const doc = new DOMParser({ onError: () => { throw new Error('Malformed SVG'); } }).parseFromString(input, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Expected SVG namespace/root');
  let count = 0; let changed = false;
  const documents = new Map<string, typeof doc>();
  let expansions = 0;
  function expand(element: NonNullable<typeof root>, chain: string[] = [], depth = 0) {
    if (depth > 32 || ++expansions > 2000) throw new Error('SVG reference budget');
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType !== 1) continue;
      const nested = child as NonNullable<typeof root>;
      if (nested.localName !== 'use') { expand(nested, chain, depth + 1); continue; }
      const href = nested.getAttribute('href') ?? nested.getAttribute('xlink:href') ?? '';
      const marker = href.lastIndexOf('#'); const source = marker >= 0 ? href.slice(0, marker) : ''; const id = marker >= 0 ? href.slice(marker + 1) : '';
      if (!id) { element.removeChild(nested); changed = true; continue; }
      if (chain.includes(href) || chain.length >= 16) throw new Error('Missing or cyclic SVG reference');
      let referenceDoc = doc;
      if (source) {
        const text = external.get(source);
        if (!text || text.length > 1000000 || /<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error('Unavailable external SVG reference');
        if (!documents.has(source)) documents.set(source, new DOMParser({ onError: () => { throw new Error('Malformed SVG reference'); } }).parseFromString(text, 'image/svg+xml'));
        referenceDoc = documents.get(source)!;
      }
      const target = referenceDoc.getElementById(id);
      if (!target || target.namespaceURI !== root!.namespaceURI) throw new Error('Missing SVG reference target');
      const clone = doc.importNode(target, true);
      const wrapper = doc.createElementNS(root!.namespaceURI, 'g');
      for (const attribute of Array.from(nested.attributes)) if (!['href', 'xlink:href', 'x', 'y'].includes(attribute.name)) wrapper.setAttribute(attribute.name, attribute.value);
      const x = nested.getAttribute('x') ?? '0'; const y = nested.getAttribute('y') ?? '0';
      if (/^-?\d+(\.\d+)?$/.test(x) && /^-?\d+(\.\d+)?$/.test(y) && (x !== '0' || y !== '0')) wrapper.setAttribute('transform', `translate(${x} ${y}) ${wrapper.getAttribute('transform') ?? ''}`);
      if (clone.localName === 'symbol') {
        const view = doc.createElementNS(root!.namespaceURI, 'svg');
        for (const attribute of Array.from(clone.attributes)) view.setAttribute(attribute.name, attribute.value);
        while (clone.firstChild) view.appendChild(clone.firstChild);
        wrapper.appendChild(view);
      } else wrapper.appendChild(clone);
      element.replaceChild(wrapper, nested);
      // External references inside a sprite resolve in that sprite, not the referring document.
      if (source) for (const use of Array.from(wrapper.getElementsByTagName('use'))) {
        const nestedHref = use.getAttribute('href') ?? use.getAttribute('xlink:href') ?? '';
        if (nestedHref.startsWith('#')) use.setAttribute('href', source + nestedHref);
      }
      expand(wrapper, [...chain, href], depth + 1);
    }
  }
  expand(root);
  function clean(element: typeof root, depth: number) {
    if (!element || ++count > 2000 || depth > 32) throw new Error('SVG traversal budget');
    for (let i = element.attributes.length - 1; i >= 0; i--) {
      const attribute = element.attributes.item(i)!;
      if (attribute.name === 'xmlns' && element === root) continue;
      const value = attribute.value;
      const localPaint = /^url\(#[a-zA-Z0-9_-]+\)$/;
      if (!attributes.has(attribute.name) || value.length > 20000 || /[<>\\&]|(?:https?:|data:|javascript:|@|\/\*)/i.test(value) || (/url\s*\(/i.test(value) && !localPaint.test(value)) || !/^[a-zA-Z0-9_#.,%+\-()\s]*$/.test(value)) {
        element.removeAttributeNode(attribute); changed = true;
      }
    }
    for (const child of Array.from(element.childNodes)) {
      if (child.nodeType === 1) {
        const nested = child as typeof root;
        if (!nested || !tags.has(nested.localName ?? '') || nested.namespaceURI !== root!.namespaceURI) { element.removeChild(child); changed = true; }
        else clean(nested, depth + 1);
      } else if (child.nodeType !== 3 || !['title', 'desc'].includes(element.localName ?? '')) { element.removeChild(child); }
    }
  }
  clean(root, 0);
  return { bytes: Buffer.from(new XMLSerializer().serializeToString(root)), changed };
}

export function externalSvgReferences(input: string): string[] {
  if (input.length > 1000000 || /<!DOCTYPE|<!ENTITY/i.test(input)) throw new Error('SVG input budget/DTD policy');
  const doc = new DOMParser({ onError: () => { throw new Error('Malformed SVG'); } }).parseFromString(input, 'image/svg+xml');
  return [...new Set(Array.from(doc.getElementsByTagName('use')).slice(0, 100).map(el => el.getAttribute('href') ?? el.getAttribute('xlink:href') ?? '').filter(href => href.includes('#') && !href.startsWith('#')).map(href => href.slice(0, href.lastIndexOf('#'))))];
}
