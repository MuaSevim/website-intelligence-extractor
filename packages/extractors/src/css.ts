import * as css from 'css-tree';
export interface CssReference { url: string; kind: 'image' | 'font'; family?: string; weight?: string; style?: string }
export function inspectCss(text: string, base: string): CssReference[] {
  const result: CssReference[] = [];
  const tree = css.parse(text, { positions: false });
  let nodes = 0;
  css.walk(tree, function (node) {
    if (++nodes > 20000) throw new Error('CSS traversal budget');
    if (node.type !== 'Url' || result.length >= 100) return;
    const font = this.atrule?.name.toLowerCase() === 'font-face';
    const details: Record<string, string> = {};
    if (font && this.atrule?.block) css.walk(this.atrule.block, item => { if (item.type === 'Declaration') details[item.property] = css.generate(item.value).slice(0, 200); });
    result.push({ url: new URL(node.value, base).href, kind: font ? 'font' : 'image', ...(font ? { family: details['font-family'] ?? '', weight: details['font-weight'] ?? 'normal', style: details['font-style'] ?? 'normal' } : {}) });
  });
  return result;
}
