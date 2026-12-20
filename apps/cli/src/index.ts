#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFileSync } from 'node:fs';
import { PolicyError, parseTarget } from '../../../packages/core/src/policy.js';
export async function main(args: string[]) {
  let parsed;
  try { parsed = parseArgs({ args, allowPositionals: true, options: { help: { type: 'boolean' }, version: { type: 'boolean' }, doctor: { type: 'boolean' }, fixture: { type: 'boolean' }, 'fixture-name': { type: 'string' }, viewport: { type: 'string' }, 'color-scheme': { type: 'string' }, screenshot: { type: 'boolean' }, scope: { type: 'string' }, 'max-pages': { type: 'string' }, out: { type: 'string' } } }); }
  catch (error) { console.error(String(error)); return 2; }
  if (parsed.values.help) { console.log('site-extract <url> | --fixture [--fixture-name static|spa|css-heavy|semantics|crawl|blocked|brand] [--out <directory>]\n--viewport desktop|mobile  --color-scheme light|dark  --screenshot\n--scope site --max-pages 2..5 (bounded robots-aware crawl)\n--help  --version  --doctor\nURL capture requires Docker Linux containers and the locally built isolation image.'); return 0; }
  if (parsed.values.doctor) { const { isolationStatus } = await import('../../../packages/browser/src/isolation.js'); const status = await isolationStatus(); console.log(status.message); return status.available ? 0 : 3; }
  if (parsed.values.version) {
    const metadata = new URL(import.meta.url.includes('/dist/') ? '../../../../package.json' : '../../../package.json', import.meta.url);
    console.log((JSON.parse(readFileSync(metadata, 'utf8')) as { version: string }).version); return 0;
  }
  try {
    const name = parsed.values['fixture-name'] ?? 'static';
    if (!['static', 'spa', 'css-heavy', 'semantics', 'crawl', 'blocked', 'brand'].includes(name) || (parsed.values['fixture-name'] && !parsed.values.fixture)) { console.error('Invalid fixture selection'); return 2; }
    const maxPages = Number(parsed.values['max-pages'] ?? (parsed.values.scope === 'site' ? '3' : '1'));
    if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 5 || (maxPages > 1 && parsed.values.scope !== 'site') || (parsed.values.scope && (parsed.values.scope !== 'site' || maxPages < 2))) { console.error('Use --scope site with --max-pages 2..5 for crawling'); return 2; }
    const viewport = parsed.values.viewport ?? 'desktop'; const colorScheme = parsed.values['color-scheme'] ?? 'light';
    if (!['desktop', 'mobile'].includes(viewport) || !['light', 'dark'].includes(colorScheme)) { console.error('Invalid viewport or color scheme'); return 2; }
    if (parsed.positionals.length === 1 && !parsed.values.fixture) {
      parseTarget(parsed.positionals[0]!);
      try { const { runPublic } = await import('./public.js'); return await runPublic(parsed.positionals[0]!, parsed.values.out, { viewport: viewport as 'desktop' | 'mobile', colorScheme: colorScheme as 'light' | 'dark', maxPages, screenshot: parsed.values.screenshot }); }
      catch (error) { console.error(error instanceof Error ? error.message : String(error)); return error instanceof PolicyError ? 3 : 1; }
    }
    if (parsed.values.fixture && parsed.positionals.length === 0) {
      try { const { runFixture } = await import('./fixture.js'); return await runFixture(parsed.values.out, name as 'static' | 'spa' | 'css-heavy' | 'semantics' | 'crawl' | 'blocked', { viewport: viewport as 'desktop' | 'mobile', colorScheme: colorScheme as 'light' | 'dark', maxPages, screenshot: parsed.values.screenshot }); }
      catch (error) { console.error(error instanceof Error ? error.message : String(error)); return 1; }
    }
    console.error('Provide a URL or --fixture. See --help.'); return 2;
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); return error instanceof PolicyError ? 3 : 2; }
}
process.exitCode = await main(process.argv.slice(2));
