import { build } from 'esbuild';
import opentype from 'opentype.js';
import { mkdirSync, writeFileSync } from 'node:fs';
export async function fixtureAssets() {
  mkdirSync('dist/fixtures', { recursive: true });
  await build({ entryPoints: ['fixtures/client.ts'], bundle: true, minify: true, platform: 'browser', outfile: 'dist/fixtures/spa.js', define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'inline' });
  const shape = new opentype.Path(); shape.moveTo(50, 0); shape.lineTo(300, 700); shape.lineTo(550, 0); shape.close();
  const font = new opentype.Font({ familyName: 'OwnedFixture', styleName: 'Regular', unitsPerEm: 1000, ascender: 800, descender: -200, glyphs: [new opentype.Glyph({ name: '.notdef', advanceWidth: 600, path: new opentype.Path() }), new opentype.Glyph({ name: 'A', unicode: 65, advanceWidth: 600, path: shape })] });
  writeFileSync('dist/fixtures/fixture.otf', Buffer.from(font.toArrayBuffer()));
}
