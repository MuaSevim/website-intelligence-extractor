import { describe, expect, it } from 'vitest';
import { Budgets, ExecutionPlan, ExportManifest, Finding, jsonSchemas } from '../packages/core/src/schemas.js';
import { fixtureRequestAllowed, isPublicAddress, parseTarget, redactUrl, requirePublicEnforcement, safePath } from '../packages/core/src/policy.js';
import { startFixture, pixel } from '../fixtures/server.js';
describe('policy', () => {
  it.each(['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.0.1', '169.254.169.254', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '224.0.0.1', '0.0.0.0'])('rejects special address %s', ip => expect(isPublicAddress(ip)).toBe(false));
  it('fails closed even for public destinations', () => { expect(isPublicAddress('8.8.8.8')).toBe(true); expect(() => requirePublicEnforcement('https://public.invalid')).toThrow('disabled'); });
  it.each(['file:///etc/passwd', 'ftp://host/', 'https://user:password@host'])('rejects target %s', url => expect(() => parseTarget(url)).toThrow());
  it('restricts every fixture request to exact origin and safe methods', () => {
    const origin = 'http://127.0.0.1:1234';
    expect(fixtureRequestAllowed(origin + '/asset', origin, 'GET')).toBe(true);
    for (const url of ['http://127.1:1235', 'http://169.254.169.254', 'https://public.invalid', 'file:///secret']) expect(fixtureRequestAllowed(url, origin, 'GET')).toBe(false);
    expect(fixtureRequestAllowed(origin, origin, 'POST')).toBe(false);
  });
  it('redacts query values, credentials and fragments', () => { const value = redactUrl('https://u:secret@host/x?token=secret&other=private#secret'); expect(value).not.toContain('secret'); expect(value).not.toContain('private'); });
  it.each(['../secret', 'x/../../evil.png', 'C:/evil.png', 'con.png', 'media/aux.png', 'a\\b.png'])('rejects unsafe member %s', p => expect(() => safePath(p)).toThrow());
});
it('validates strict versioned contracts and exports JSON schemas', () => {
  expect(ExecutionPlan.parse({ url: 'https://host.invalid', policy: 'public', budgets: {} }).budgets.maxPages).toBe(1);
  expect(() => Budgets.parse({ maxPages: 2 })).toThrow();
  expect(() => Finding.parse({ kind: 'copy', text: 'missing provenance' })).toThrow();
  expect(() => ExportManifest.parse({ schemaVersion: '2.0.0' })).toThrow();
  expect(Object.keys(jsonSchemas())).toHaveLength(5);
});
it('serves owned fixture HTML and exact image bytes', async () => {
  const server = await startFixture();
  try { expect(await (await fetch(server.origin)).text()).toContain('Website inventory fixture'); expect(Buffer.from(await (await fetch(server.origin + '/pixel.png')).arrayBuffer())).toEqual(pixel); } finally { await server.close(); }
});
