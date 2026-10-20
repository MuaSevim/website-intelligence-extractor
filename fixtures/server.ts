import { createServer } from 'node:http';
import { crc32, deflateSync } from 'node:zlib';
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
  '/style.css': ['text/css', '@font-face{font-family:Fixture;src:url(/font.svg#fixture)}body{color:#123456;background:#ffffff}.hero{background-image:url(/pixel.png);width:40px;height:40px}'],
  '/font.svg': ['image/svg+xml', font], '/icon.svg': ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/></svg>']
};
export async function startFixture() {
  const server = createServer((req, res) => { const route = routes[req.url?.split('?')[0] ?? '']; if (!route) { res.writeHead(404).end(); return; } res.writeHead(200, { 'content-type': route[0], 'content-length': Buffer.byteLength(route[1]) }); res.end(route[1]); });
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const address = server.address(); if (!address || typeof address === 'string') throw new Error('Fixture bind failed');
  return { origin: `http://127.0.0.1:${address.port}`, close: () => new Promise<void>((resolve, reject) => { server.close(e => e ? reject(e) : resolve()); server.closeAllConnections(); }) };
}
