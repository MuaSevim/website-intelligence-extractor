import spawn from 'cross-spawn';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { ExportManifest, Diagnostics } from '../dist/packages/core/src/schemas.js';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
function run(args, cwd = process.cwd()) {
  const result = spawn.sync(npm, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  assert.equal(result.status, 0, `npm ${args[0]} failed: ${result.error ?? ''}`);
  return result.stdout;
}
mkdirSync('artifacts', { recursive: true });
const root = mkdtempSync(resolve('artifacts/package-check-'));
const dry = JSON.parse(run(['pack', '--dry-run', '--json', '--ignore-scripts']))[0];
const allowed = /^(package\.json|README\.md|LICENSE|THIRD-PARTY-NOTICES\.md|dist\/(apps\/cli\/src\/[^/]+\.js|packages\/[^/]+\/src\/[^/]+\.js|packages\/browser\/src\/seccomp\.json|fixtures\/(server\.js|spa\.js|fixture\.otf)))$/;
for (const file of dry.files) assert.match(file.path, allowed, `Unexpected package member: ${file.path}`);
assert(dry.files.some(file => file.path === 'dist/apps/cli/src/index.js'));
const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(manifest.license, 'MIT');
assert.equal(manifest.bin['site-extract'], 'dist/apps/cli/src/index.js');
assert(readFileSync(manifest.bin['site-extract'], 'utf8').startsWith('#!/usr/bin/env node'));
writeFileSync(join(root, 'dry-run.json'), JSON.stringify(dry, null, 2));
const packed = JSON.parse(run(['pack', '--json', '--ignore-scripts', '--pack-destination', root]))[0];
const consumer = join(root, 'consumer'); mkdirSync(consumer);
writeFileSync(join(consumer, 'package.json'), JSON.stringify({ name: 'local-cli-verification', private: true, version: '1.0.0' }));
const tarball = join(root, packed.filename);
// Pin the consumer to the checkout's Playwright so provisioned browser binaries match (a floating range could resolve to a newer release).
const playwrightVersion = JSON.parse(readFileSync('node_modules/playwright/package.json', 'utf8')).version;
run(['install', '--ignore-scripts', '--no-audit', '--no-fund', tarball, `playwright@${playwrightVersion}`], consumer);
const bin = join(consumer, 'node_modules', '.bin', process.platform === 'win32' ? 'site-extract.cmd' : 'site-extract');
function cli(args) { return spawn.sync(bin, args, { cwd: consumer, encoding: 'utf8' }); }
assert.equal(cli(['--help']).status, 0);
assert.equal(cli(['--version']).stdout.trim(), manifest.version);
assert.equal(cli(['http://127.0.0.1']).status, 3);
const capture = cli(['--fixture', '--out', 'capture']);
assert.equal(capture.status, 0, capture.stderr + capture.stdout);
const zip = unzipSync(readFileSync(join(consumer, 'capture.zip')));
const exported = ExportManifest.parse(JSON.parse(Buffer.from(zip['manifest.json']).toString()));
Diagnostics.parse(JSON.parse(Buffer.from(zip['report.json']).toString()));
assert.deepEqual(Object.keys(zip).sort(), exported.files);
for (const name of ['spa', 'css-heavy']) {
  const result = cli(['--fixture', '--fixture-name', name, '--out', name]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const members = unzipSync(readFileSync(join(consumer, `${name}.zip`)));
  const manifest = ExportManifest.parse(JSON.parse(Buffer.from(members['manifest.json']).toString()));
  assert.deepEqual(Object.keys(members).sort(), manifest.files);
}
assert.equal(cli(['--fixture', '--fixture-name', 'blocked', '--out', 'blocked']).status, 4);
console.log(JSON.stringify({ package: packed.filename, packageFiles: dry.files.length, installedBin: 'passed', fixtureZip: join(consumer, 'capture.zip') }, null, 2));
