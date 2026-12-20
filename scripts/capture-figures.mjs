// Renders control-center screenshots from an export folder: node scripts/capture-figures.mjs <export-dir> <out-dir>
// Used for documentation figures. Output of third-party captures must stay out of git (exports/ is ignored).
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const dir = process.argv[2]; const out = process.argv[3]; mkdirSync(out, { recursive: true });
const url = h => pathToFileURL(dir + '/index.html').href + '#' + h;
const browser = await chromium.launch({ chromiumSandbox: true });
const problems = [], reqs = [];
async function page(scheme, w, h) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 2 }); const p = await c.newPage();
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); }); p.on('pageerror', e => problems.push(e.message)); p.on('request', r => { if (!r.url().startsWith('file:')) reqs.push(r.url()); });
  return p;
}
async function section(p, name, id) { await p.locator(`[data-sec="${id}"]`).scrollIntoViewIfNeeded(); await p.evaluate(s => document.querySelector(`[data-sec="${s}"]`).scrollIntoView({ behavior: 'instant' }), id); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${name}.png` }); }
let p = await page('light', 1440, 1000);
await p.goto(url('design')); await p.waitForTimeout(900);
await p.screenshot({ path: `${out}/fig1-design-top.png` });
await p.screenshot({ path: `${out}/fig-design-full.png`, fullPage: true });
for (const [name, id] of [['fig2-color', 'color'], ['fig3-type', 'type'], ['fig4-shape', 'shape'], ['fig5-tokens', 'tokens'], ['fig6-marks', 'marks'], ['fig7-voice', 'voice']]) await section(p, name, id);
for (const [name, tab] of [['fig8-content', 'content'], ['fig9-media', 'media'], ['fig10-structure', 'links'], ['fig11-coverage', 'coverage'], ['fig12-raw-data', 'explore']]) { await p.goto(url(tab)); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/${name}.png` }); }
await p.goto(url('media')); await p.waitForTimeout(600); await p.locator('.tile').nth(1).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/fig-media-detail.png` });
await p.context().close();
p = await page('dark', 1440, 1000); await p.goto(url('design')); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/fig-design-dark.png` }); await section(p, 'fig-color-dark', 'color'); await p.context().close();
p = await page('light', 390, 844); await p.goto(url('design')); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/fig-design-mobile.png` }); await section(p, 'fig-color-mobile', 'color');
console.log('non-file requests', reqs.length, 'problems', problems);
await browser.close();
