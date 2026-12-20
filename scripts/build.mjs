import { execFileSync } from 'node:child_process';
import { chmodSync, copyFileSync } from 'node:fs';
import { fixtureAssets } from './fixture-assets.mjs';
await fixtureAssets();
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json'], { stdio: 'inherit' });
chmodSync('dist/apps/cli/src/index.js', 0o755);
copyFileSync('isolation/seccomp.json', 'dist/packages/browser/src/seccomp.json');
