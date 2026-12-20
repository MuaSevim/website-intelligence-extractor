import { createServer } from 'node:http';
import { crc32, deflateSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
function pngChunk(type: string, payload: Buffer): Buffer {
  const bytes = Buffer.concat([Buffer.from(type), payload]);
  const length = Buffer.alloc(4); length.writeUInt32BE(payload.length);
  const checksum = Buffer.alloc(4); checksum.writeUInt32BE(crc32(bytes));
  return Buffer.concat([length, bytes, checksum]);
}
const dimensions = Buffer.alloc(13);
dimensions.writeUInt32BE(1, 0); dimensions.writeUInt32BE(1, 4); dimensions[8] = 8; dimensions[9] = 6;
export const pixel = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', dimensions), pngChunk('IDAT', deflateSync(Buffer.from([0, 18, 52, 86, 255]))), pngChunk('IEND', Buffer.alloc(0))]);
// Self-authored SVG font sample; legacy SVG fonts are intentionally not claimed as Chromium-loadable.
const font = '<svg xmlns="http://www.w3.org/2000/svg"><defs><font id="fixture" horiz-adv-x="600"><font-face font-family="Fixture" units-per-em="1000"/><missing-glyph horiz-adv-x="600"/><glyph unicode="A" d="M0 0L300 700L600 0Z"/></font></defs></svg>';
export const html = `<!doctype html><html lang="en"><head><title>Owned fixture</title><meta name="description" content="Self-authored capture fixture"><meta property="og:title" content="Owned fixture"><link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/style.css"></head><body><nav><a href="#main">Home</a></nav><main id="main"><h1>Website inventory fixture</h1><p>Local content with provenance.</p><img src="/pixel.png" alt="Fixture pixel"><img src="/duplicate.png" alt="Same bytes"><div class="hero">Background sample</div><svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg><button type="button">Read more</button></main><footer>Owned fixture footer</footer></body></html>`;
const routes: Record<string, [string, string | Buffer]> = {
  '/': ['text/html', html], '/pixel.png': ['image/png', pixel], '/duplicate.png': ['image/png', pixel],
  '/style.css': ['text/css', 'body{color:#123456;background:#ffffff}.hero{background-image:url(/pixel.png);width:40px;height:40px}'],
  '/font.svg': ['image/svg+xml', font], '/icon.svg': ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/></svg>']
};
export const fixtureNames = ['static', 'spa', 'css-heavy', 'semantics', 'crawl', 'blocked', 'brand'] as const;
export type FixtureName = typeof fixtureNames[number];
export const expected = {
  static: { assets: ['/pixel.png', '/duplicate.png', '/icon.svg'], copy: ['Home', 'Website inventory fixture', 'Local content with provenance.', 'Read more', 'Owned fixture footer'] },
  spa: { assets: ['/dynamic.png'], copy: ['React fixture', 'Hydrated local content.'] },
  'css-heavy': { assets: ['/pixel.png', '/wide.png', '/small.png', '/lazy.png', '/pseudo.png', '/icon.svg', '/fixture.otf'], copy: ['CSS fixture', 'Styled local content.', 'Local link'] }
};
function builtAsset(name: string) {
  const local = new URL(name, import.meta.url);
  return readFileSync(existsSync(local) ? local : new URL(`../dist/fixtures/${name}`, import.meta.url));
}
const cssHtml = `<!doctype html><html><head><title>CSS fixture</title><link rel="stylesheet" href="/heavy.css"><link rel="icon" href="/icon.svg"><meta property="og:title" content="CSS fixture"><meta property="og:image" content="/wide.png"><script type="application/ld+json">{"@type":"Organization","name":"Owned fixture"}</script></head><body><main><h1>CSS fixture</h1><p>Styled local content.</p><span class="font">A</span><a href="/#local">Local link</a><picture><source media="(min-width: 800px)" srcset="/wide.png 2x, /small.png 1x"><img src="/pixel.png" alt="Responsive"></picture><div class="paint"></div><svg viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/></svg><div style="height:1200px"></div><img loading="lazy" src="/lazy.png" alt="Lazy asset"></main></body></html>`;
const brandHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Orbit Launch Services</title><meta name="description" content="Orbit Launch Services is an invented company used to demonstrate design capture: small rockets, clear prices, one friendly team."><link rel="stylesheet" href="/brand.css"></head><body><header><a href="/" aria-label="Orbit Launch Services logo"><svg class="logo" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="26" cy="10" r="4" fill="currentColor"/></svg></a><nav><a href="/vehicles">Vehicles</a><a href="/missions">Missions</a><a href="/company">Company</a><a href="/contact">Contact</a></nav></header><main><section class="hero"><div class="eyebrow">Next launch in 12 days</div><h1>Small rockets. Big orbits.</h1><p>Orbit is an invented launch provider. This page exists to show what a design capture can read from a real browser.</p><a class="btn" href="/book">Book a launch</a></section><section class="cards"><article class="card"><img src="/art-1.svg" alt="Ring over horizon"><h2>Rideshare</h2><p>Share a ride to low Earth orbit with transparent per-kilogram pricing.</p></article><article class="card"><img src="/art-2.svg" alt="Dotted arc"><h2>Dedicated</h2><p>Your payload, your schedule, your orbit. One vehicle, one customer.</p></article><article class="card"><img src="/art-3.svg" alt="Stacked bars"><h2>Support</h2><p>Integration engineers answer in hours, not weeks.</p></article></section></main></body></html>`;
const brandCss = ':root{--brand:#ff5a1f;--ink:#0b1020;--paper:#f6f4ef;--radius:14px;--shadow:0 12px 32px rgba(11,16,32,.18)}@font-face{font-family:OwnedFixture;src:url(/fixture.otf);font-weight:400;font-style:normal}body{margin:0;background:#0b1020;color:#f6f4ef;font-family:OwnedFixture,system-ui,sans-serif}header{display:flex;align-items:center;gap:32px;padding:20px 48px;background:#0b1020}.logo{color:#ff5a1f;width:36px;height:36px;display:block}nav a{color:#f6f4ef;text-decoration:none;text-transform:uppercase;letter-spacing:.12em;font-size:12px;margin-right:24px}.hero{padding:96px 48px;background:#0b1020}.eyebrow{font-size:12px;letter-spacing:.2em;text-transform:uppercase;color:#ff5a1f;margin-bottom:16px}.hero h1{font-size:64px;line-height:1.02;font-weight:700;letter-spacing:-.02em;margin:0 0 16px}.hero p{font-size:20px;line-height:1.5;color:#c9c6bd;max-width:560px}.btn{display:inline-block;background:#ff5a1f;color:#0b1020;padding:14px 28px;border-radius:999px;font-weight:700;text-decoration:none}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:64px 48px;background:#f6f4ef;color:#0b1020}.card{background:#fff;border-radius:14px;box-shadow:0 12px 32px rgba(11,16,32,.18);padding:24px}.card img{width:100%;height:120px;object-fit:cover;border-radius:8px;background:#0b1020}.card h2{font-size:24px;margin:16px 0 8px}.card p{font-size:16px;line-height:1.5;color:#4a4f60;margin:0}@media (min-width:768px){.cards{gap:32px}}@media (max-width:480px){.hero h1{font-size:40px}.cards{grid-template-columns:1fr}}';
const brandArt = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120"><rect width="240" height="120" fill="#0b1020"/>${body}</svg>`;
const semanticsHtml = `<!doctype html><html><head><title>Semantics fixture</title><style>body{color:rgb(18,52,86)}@media(prefers-color-scheme:dark){body{color:rgb(240,240,240);background:#111}}</style></head><body><header><a href="/"><img src="/logo.png" alt="Owned brand logo"></a></header><main><h1>Semantics fixture</h1><p hidden>Hidden reference copy</p><div id="cookie-consent"><p>Cookie preference sample</p></div><div id="shadow-host"></div><svg viewBox="0 0 10 10"><defs><symbol id="shape" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></symbol></defs><use href="#shape"/></svg><svg viewBox="0 0 10 10"><use href="/sprite.svg#external"/></svg><picture><source media="(max-width:600px)" srcset="/small.png 1x"><img src="/wide.png" alt="Viewport sample"></picture></main><script>const root=document.querySelector('#shadow-host').attachShadow({mode:'open'});root.innerHTML='<section><h2>Shadow heading</h2><p>Shadow copy</p><img src="/shadow.png" alt="Shadow asset"><div id="nested"></div></section>';root.querySelector('#nested').attachShadow({mode:'open'}).innerHTML='<p>Nested shadow copy</p>';</script></body></html>`;
export async function startFixture(name: FixtureName = 'static') {
  const extra: Record<string, [string, string | Buffer]> = name === 'static' ? {} : {
    '/': ['text/html', name === 'spa' ? '<!doctype html><html><head><title>React fixture</title></head><body><div id="root"></div><script src="/spa.js"></script></body></html>' : name === 'blocked' ? '<!doctype html><h1>Blocked fixture</h1><img src="http://127.0.0.1:1/forbidden.png">' : name === 'semantics' ? semanticsHtml : name === 'brand' ? brandHtml : cssHtml],
    '/brand.css': ['text/css', brandCss],
    '/art-1.svg': ['image/svg+xml', brandArt('<circle cx="120" cy="150" r="110" fill="none" stroke="#ff5a1f" stroke-width="6"/><circle cx="120" cy="150" r="84" fill="none" stroke="#f6f4ef" stroke-width="2"/>')],
    '/art-2.svg': ['image/svg+xml', brandArt('<path d="M20 100 Q120 -20 220 100" fill="none" stroke="#f6f4ef" stroke-width="3" stroke-dasharray="2 8"/><circle cx="120" cy="40" r="10" fill="#ff5a1f"/>')],
    '/art-3.svg': ['image/svg+xml', brandArt('<rect x="40" y="60" width="28" height="40" fill="#f6f4ef"/><rect x="86" y="36" width="28" height="64" fill="#ff5a1f"/><rect x="132" y="20" width="28" height="80" fill="#f6f4ef"/>')],
    '/sprite.svg': ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg"><symbol id="external" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/></symbol></svg>'],
    '/spa.js': ['text/javascript', builtAsset('spa.js')], '/fixture.otf': ['font/otf', builtAsset('fixture.otf')],
    '/heavy.css': ['text/css', '@font-face{font-family:OwnedFixture;src:url(/fixture.otf);font-weight:400;font-style:normal}body{color:#123456;background:#fff}.font{font-family:OwnedFixture}.paint{width:40px;height:40px;background-image:url(/pixel.png)}.paint::before{content:"";display:block;width:10px;height:10px;background-image:url(/pseudo.png)}'],
    ...Object.fromEntries(['/dynamic.png', '/wide.png', '/small.png', '/lazy.png', '/pseudo.png', '/logo.png', '/shadow.png'].map(path => [path, ['image/png', pixel] as [string, Buffer]]))
  };
  const hits: string[] = [];
  const server = createServer((req, res) => {
    const path = req.url?.split('?')[0] ?? ''; hits.push(path);
    if (name === 'crawl') {
      const origin = `http://${req.headers.host}`;
      const pages: Record<string, [string, string]> = {
        '/robots.txt': ['text/plain', `User-agent: *\nDisallow: /private\nSitemap: ${origin}/sitemap.xml\n`],
        '/sitemap.xml': ['application/xml', `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/about</loc></url><url><loc>${origin}/private</loc></url></urlset>`],
        '/': ['text/html', '<!doctype html><nav><a href="/">Home</a></nav><main><h1>Crawl home</h1><a href="/about">About</a><a href="/private">Private</a><img src="/pixel.png" alt="Shared image"></main>'],
        '/about': ['text/html', '<!doctype html><nav><a href="/">Home</a></nav><main><h1>About fixture</h1><p>Owned second page.</p><img src="/duplicate.png" alt="Shared bytes"></main>'],
        '/private': ['text/html', '<!doctype html><h1>This page must not be requested</h1>']
      };
      const page = pages[path]; if (page) { res.writeHead(200, { 'content-type': page[0] }).end(page[1]); return; }
    }
    const route = extra[path] ?? routes[path]; if (!route) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': route[0], 'content-length': Buffer.byteLength(route[1]) }); res.end(route[1]);
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('Fixture bind failed');
  return { origin: `http://127.0.0.1:${address.port}`, hits, close: () => new Promise<void>((resolve, reject) => { server.close(e => e ? reject(e) : resolve()); server.closeAllConnections(); }) };
}
