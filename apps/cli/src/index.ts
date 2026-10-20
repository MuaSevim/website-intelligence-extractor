import { parseArgs } from 'node:util';
import { PolicyError, requirePublicEnforcement } from '../../../packages/core/src/policy.js';
export async function main(args: string[]) {
  let parsed;
  try { parsed = parseArgs({ args, allowPositionals: true, options: { help: { type: 'boolean' }, version: { type: 'boolean' }, fixture: { type: 'boolean' }, out: { type: 'string' } } }); }
  catch (error) { console.error(String(error)); return 2; }
  if (parsed.values.help) { console.log('site-extract <url> | --fixture [--out <directory>]\n--help  --version\nPublic capture is disabled until egress enforcement is verified.'); return 0; }
  if (parsed.values.version) { console.log('0.1.0'); return 0; }
  try {
    if (parsed.positionals.length === 1 && !parsed.values.fixture) requirePublicEnforcement(parsed.positionals[0]!);
    if (parsed.values.fixture && parsed.positionals.length === 0) {
      try { const { runFixture } = await import('./fixture.js'); return await runFixture(parsed.values.out); }
      catch (error) { console.error(error instanceof Error ? error.message : String(error)); return 1; }
    }
    console.error('Provide a URL or --fixture. See --help.'); return 2;
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); return error instanceof PolicyError ? 3 : 2; }
}
process.exitCode = await main(process.argv.slice(2));
