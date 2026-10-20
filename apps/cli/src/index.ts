#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { readFileSync } from 'node:fs';
import { PolicyError, requirePublicEnforcement } from '../../../packages/core/src/policy.js';
export async function main(args: string[]) {
  let parsed;
  try { parsed = parseArgs({ args, allowPositionals: true, options: { help: { type: 'boolean' }, version: { type: 'boolean' }, fixture: { type: 'boolean' }, 'fixture-name': { type: 'string' }, out: { type: 'string' } } }); }
  catch (error) { console.error(String(error)); return 2; }
  if (parsed.values.help) { console.log('site-extract <url> | --fixture [--fixture-name static|spa|css-heavy|blocked] [--out <directory>]\n--help  --version\nPublic capture is disabled until egress enforcement is verified.'); return 0; }
  if (parsed.values.version) {
    const metadata = new URL(import.meta.url.includes('/dist/') ? '../../../../package.json' : '../../../package.json', import.meta.url);
    console.log((JSON.parse(readFileSync(metadata, 'utf8')) as { version: string }).version); return 0;
  }
  try {
    const name = parsed.values['fixture-name'] ?? 'static';
    if (!['static', 'spa', 'css-heavy', 'blocked'].includes(name) || (parsed.values['fixture-name'] && !parsed.values.fixture)) { console.error('Invalid fixture selection'); return 2; }
    if (parsed.positionals.length === 1 && !parsed.values.fixture) requirePublicEnforcement(parsed.positionals[0]!);
    if (parsed.values.fixture && parsed.positionals.length === 0) {
      try { const { runFixture } = await import('./fixture.js'); return await runFixture(parsed.values.out, name as 'static' | 'spa' | 'css-heavy' | 'blocked'); }
      catch (error) { console.error(error instanceof Error ? error.message : String(error)); return 1; }
    }
    console.error('Provide a URL or --fixture. See --help.'); return 2;
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); return error instanceof PolicyError ? 3 : 2; }
}
process.exitCode = await main(process.argv.slice(2));
