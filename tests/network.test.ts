import { expect, it } from 'vitest';
import { resolvePublic, PublicTransport } from '../packages/browser/src/network.js';
import { containerArguments } from '../packages/browser/src/isolation.js';
import { JsonLines, WorkerMessage } from '../packages/browser/src/protocol.js';
import { Budgets } from '../packages/core/src/schemas.js';

it('rejects private and mixed DNS answers before opening any socket', async () => {
  for (const address of ['127.0.0.1', '169.254.169.254', '10.1.1.1', '::1', '::ffff:127.0.0.1', 'fc00::1']) {
    await expect(resolvePublic('https://owned.invalid', async () => [{ address: '8.8.8.8', family: 4 }, { address, family: address.includes(':') ? 6 : 4 }])).rejects.toThrow('non-public');
  }
});
it('pins the first validated resolution and reevaluates subsequent requests', async () => {
  let calls = 0;
  const resolver = async () => [{ address: ++calls === 1 ? '8.8.8.8' : '127.0.0.1', family: 4 }];
  const first = await resolvePublic('https://owned.invalid', resolver);
  expect(first.address.address).toBe('8.8.8.8');
  await expect(resolvePublic('https://owned.invalid', resolver)).rejects.toThrow('non-public');
  expect(first.address.address).toBe('8.8.8.8');
});
it('rejects ports, credentials, unsafe methods and non-HTTP protocols without network', async () => {
  const publicDns = async () => [{ address: '8.8.8.8', family: 4 }];
  for (const url of ['https://owned.invalid:8443', 'file:///secret', 'https://user:secret@owned.invalid']) await expect(resolvePublic(url, publicDns)).rejects.toThrow();
  await expect(new PublicTransport(Budgets.parse({})).fetch('https://owned.invalid', 'POST')).rejects.toThrow('method');
});
it('container boundary denies network, capabilities, host mounts and writable root', () => {
  const args = containerArguments('owned-test');
  expect(args[args.indexOf('--network') + 1]).toBe('none');
  expect(args[args.indexOf('--cap-drop') + 1]).toBe('ALL');
  expect(args).toContain('--read-only'); expect(args).toContain('no-new-privileges');
  expect(args).not.toContain('--privileged'); expect(args).not.toContain('--volume'); expect(args).not.toContain('--mount');
});
it('IPC framing validates bounds and rejects unsafe asset names', () => {
  const messages: unknown[] = []; const reader = new JsonLines(value => messages.push(value), 100);
  reader.push('{"type":"rea'); reader.push('dy","isolated":true,"protocol":2}\n');
  expect(WorkerMessage.parse(messages[0]).type).toBe('ready');
  expect(() => reader.push('x'.repeat(101))).toThrow('budget');
  expect(() => WorkerMessage.parse({ type: 'asset', path: '../secret', bytes: '' })).toThrow();
});
