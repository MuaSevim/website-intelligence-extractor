import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

const tags = new Set(['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'title', 'desc']);
const attributes = new Set(['id', 'viewBox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'transform', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'clip-path', 'preserveAspectRatio']);
/** Rebuild a passive, deliberately limited SVG subset; never retain active originals. */
export function sanitizeSvg(input: string): { bytes: Buffer; changed: boolean } {
  if (Buffer.byteLength(input) > 1000000 || /<!DOCTYPE|<!ENTITY/i.test(input)) throw new Error('SVG size/DTD policy');
  const doc = new DOMParser({ onError: () => { throw new Error('Malformed SVG'); } }).parseFromString(input, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Expected SVG namespace/root');
  let count = 0; let changed = false;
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
