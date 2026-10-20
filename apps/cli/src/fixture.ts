import { startFixture, type FixtureName } from '../../../fixtures/server.js';
import { captureFixture } from '../../../packages/browser/src/capture.js';
import { prepareOutput, exportCapture } from '../../../packages/exporter/src/export.js';
import type { Report } from '../../../packages/core/src/schemas.js';
export async function runFixture(out?: string, name: FixtureName = 'static'): Promise<number> {
  const directory = await prepareOutput(out ?? `exports/fixture-${Date.now()}`);
  const fixture = await startFixture(name); const controller = new AbortController();
  const stop = () => controller.abort(); process.once('SIGINT', stop); process.once('SIGTERM', stop);
  try {
    const data = await captureFixture(fixture.origin, directory, controller.signal).catch((error: unknown) => ({
      resources: [], findings: [], report: {
        status: 'failed', counts: { resources: 0, findings: 0 }, requests: [], unsupported: ['capture unavailable'],
        entries: [{ phase: 'capture', code: 'BROWSER_START_FAILED', severity: 'error', message: error instanceof Error ? error.message : 'Browser startup failed' }]
      } satisfies Report
    }));
    const { zipPath } = await exportCapture(directory, fixture.origin, data);
    console.log(JSON.stringify({ status: data.report.status, directory, zipPath, ...data.report.counts }, null, 2));
    return data.report.status === 'success' ? 0 : data.report.status === 'partial' ? 4 : 1;
  } finally { process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop); await fixture.close(); }
}
