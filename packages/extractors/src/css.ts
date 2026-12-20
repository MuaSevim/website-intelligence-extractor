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

export interface CssToken { name: string; value: string; tokenType: 'custom-property' | 'breakpoint'; scope?: string }
/** Reads the site's own design tokens from stylesheet text: CSS custom properties (with their scope) and width breakpoints. Pure parsing; nothing is evaluated. */
export function inspectTokens(text: string): CssToken[] {
  const tokens: CssToken[] = []; const seen = new Set<string>(); const tree = css.parse(text, { positions: false }); let nodes = 0;
  css.walk(tree, function (node) {
    if (++nodes > 40000) throw new Error('CSS traversal budget');
    if (tokens.length >= 400) return;
    const add = (token: CssToken) => { const key = `${token.tokenType}|${token.scope ?? ''}|${token.name}|${token.value}`; if (!seen.has(key)) { seen.add(key); tokens.push(token); } };
    if (node.type === 'Declaration' && node.property.startsWith('--') && this.rule) {
      const value = css.generate(node.value as css.CssNode).trim().slice(0, 400);
      if (value) add({ name: node.property.slice(0, 200), value, tokenType: 'custom-property', scope: css.generate(this.rule.prelude).slice(0, 120) });
    }
    if (node.type === 'Atrule' && node.name.toLowerCase() === 'media' && node.prelude) {
      for (const match of css.generate(node.prelude).matchAll(/\((min|max)-width:\s*([\d.]+)(px|em|rem)\)/g)) add({ name: match[1] === 'min' ? 'min-width' : 'max-width', value: `${match[2]}${match[3]}`, tokenType: 'breakpoint' });
    }
  });
  return tokens;
}
