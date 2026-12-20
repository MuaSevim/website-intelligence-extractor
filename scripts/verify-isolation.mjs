import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import spawn from 'cross-spawn';
import { randomUUID } from 'node:crypto';
import { startFixture } from '../dist/fixtures/server.js';
import { runIsolated, isolationStatus, containerArguments, isolationImage } from '../dist/packages/browser/src/isolation.js';
import { PublicTransport } from '../dist/packages/browser/src/network.js';
import { FixtureTransport } from '../dist/packages/browser/src/transport.js';
import { Budgets } from '../dist/packages/core/src/schemas.js';
import { prepareOutput, exportCapture } from '../dist/packages/exporter/src/export.js';

const status = await isolationStatus();
assert(status.available, status.message);
const probes = `
const assert = require('node:assert/strict');
const net = require('node:net'); const dgram = require('node:dgram');
const fs = require('node:fs');
(async () => {
  assert.equal(process.getuid(), 1000);
  const status = fs.readFileSync('/proc/self/status', 'utf8');
  assert.match(status, /CapEff:\\s+0+\\n/); assert.match(status, /NoNewPrivs:\\s+1/); assert.match(status, /Seccomp:\\s+2/);
  assert(Object.values(require('node:os').networkInterfaces()).flat().every(a => a.internal));
  for (const host of ['192.0.2.1', '169.254.169.254', '10.0.0.1', 'fd00:ec2::254']) {
    await new Promise((resolve, reject) => {
      const socket = net.connect({host, port:80, timeout:1000});
      socket.on('connect', () => {socket.destroy();reject(Error('Unexpected TCP egress'));});
      socket.on('timeout', () => {socket.destroy();reject(Error('Missing immediate network denial'));});
      socket.on('error', e => {try {assert(['ENETUNREACH','EHOSTUNREACH'].includes(e.code));resolve();} catch(e){reject(e);}});
    });
  }
  await new Promise((resolve,reject) => {
    const socket=dgram.createSocket('udp4');
    socket.send(Buffer.from('owned isolation probe'),3478,'192.0.2.1',e=>{socket.close();try{assert(e && ['ENETUNREACH','EHOSTUNREACH'].includes(e.code));resolve();}catch(e){reject(e);}});
  });
  assert.throws(()=>fs.writeFileSync('/opt/wie/write-probe','x'));
  console.log('Direct IPv4/IPv6 TCP, UDP, uid, capabilities, seccomp and read-only filesystem probes passed');
})().catch(e=>{console.error(e);process.exitCode=1;});`;
const args = containerArguments(`wie-probe-${randomUUID()}`).slice(0, -1);
const probe = spawn.sync('docker', [...args, '--entrypoint', 'node', isolationImage, '-e', probes], { encoding: 'utf8', timeout: 15000 });
assert.equal(probe.status, 0, probe.stderr + probe.stdout); console.log(probe.stdout.trim());
await mkdir('artifacts', { recursive: true });
const root = await mkdtemp(resolve('artifacts/isolation-check-'));
for (const fixtureName of ['css-heavy', 'blocked']) {
  const fixture = await startFixture(fixtureName);
  try {
    const directory = await prepareOutput(join(root, fixtureName));
    // The ONLY private exception lives in this owned-fixture test, never in the public CLI broker.
    const transport = new FixtureTransport(fixture.origin, Budgets.parse({}));
    const result = await runIsolated(fixture.origin, directory, transport, { screenshot: fixtureName === 'css-heavy' });
    assert.equal(result.report.status, fixtureName === 'blocked' ? 'partial' : 'success', JSON.stringify(result.report));
    assert(result.findings.some(finding => finding.kind === 'copy'));
    if (fixtureName === 'css-heavy') assert(result.resources.some(resource => resource.purpose === 'screenshot' && resource.representation === 'rendered'));
    assert(!result.report.requests.some(request => request.url.includes(':1/') && request.outcome === 'received'));
    await exportCapture(directory, fixture.origin, result);
  } finally { await fixture.close(); }
}
console.log(`Container namespace probe, sandboxed Chromium, owned-broker capture, forbidden destination and ZIP checks passed: ${root}`);
const fixture = await startFixture();
try {
  const directory = await prepareOutput(join(root, 'production-broker-denial'));
  const result = await runIsolated(fixture.origin, directory, new PublicTransport(Budgets.parse({})));
  assert.equal(result.report.status, 'failed');
  assert.equal(result.resources.length, 0);
  assert(!result.report.requests.some(request => request.outcome === 'received'));
  await exportCapture(directory, fixture.origin, result);
  console.log('Production broker denied the private fixture destination before any received response');
} finally { await fixture.close(); }
