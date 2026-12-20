// Renders control-center screenshots from an export folder: node scripts/capture-figures.mjs <export-dir> <out-dir>
// Used for documentation figures. Output of third-party captures must stay out of git (exports/ is ignored).
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const dir = process.argv[2]; const out = process.argv[3]; mkdirSync(out, { recursive: true });
const url = h => pathToFileURL(dir + '/index.html').href + '#' + h;
const browser = await chromium.launch({ chromiumSandbox: true });
const problems = [], reqs = [];
async function ctx(scheme, w, h) { const c = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 2 }); const p = await c.newPage();
  p.on('console', m => { if (['error','warning'].includes(m.type())) problems.push(m.text()); }); p.on('pageerror', e => problems.push(e.message)); p.on('request', r => { if (!r.url().startsWith('file:')) reqs.push(r.url()); }); return p; }
let p = await ctx('light', 1440, 900);
const tabs = ['overview','brand','content','media','links','coverage','explore'];
for (const [i, t] of tabs.entries()) { await p.goto(url(t)); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/fig${i+1}-${t}-light.png` }); }
await p.goto(url('overview')); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/fig-overview-full.png`, fullPage: true });
await p.goto(url('brand')); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/fig-brand-full.png`, fullPage: true });
await p.goto(url('media')); await p.waitForTimeout(600); await p.locator('.tile').nth(1).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/fig-media-detail.png` });
await p.close();
p = await ctx('dark', 1440, 900);
for (const t of ['overview','media']) { await p.goto(url(t)); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/fig-${t}-dark.png` }); }
await p.close();
p = await ctx('light', 390, 844);
for (const t of ['overview','brand']) { await p.goto(url(t)); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/fig-${t}-mobile.png`, fullPage: false }); }
console.log('non-file requests', reqs.length, 'problems', problems);
await browser.close();
