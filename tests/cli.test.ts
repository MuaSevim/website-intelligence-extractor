import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const exec = promisify(execFile);
it('CLI help/version work, and input and public-policy failures have exact exit codes', async () => {
  const run = (args: string[]) => exec(process.execPath, ['--import', 'tsx', 'apps/cli/src/index.ts', ...args]);
  expect((await run(['--help'])).stdout).toContain('site-extract');
  expect((await run(['--version'])).stdout.trim()).toBe((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version);
  await expect(run([])).rejects.toMatchObject({ code: 2 });
  await expect(run(['--unknown'])).rejects.toMatchObject({ code: 2 });
  await expect(run(['https://public.invalid'])).rejects.toMatchObject({ code: 3 });
});
