import { startFixture, type FixtureName } from '../../../fixtures/server.js';
import { capturePage, type CaptureOptions } from '../../../packages/browser/src/capture.js';
import { prepareOutput, exportCapture } from '../../../packages/exporter/src/export.js';
import type { Report } from '../../../packages/core/src/schemas.js';
import { Budgets } from '../../../packages/core/src/schemas.js';
import { crawlSite } from '../../../packages/core/src/crawl.js';
import { FixtureTransport } from '../../../packages/browser/src/transport.js';
export async function runFixture(out?: string, name: FixtureName = 'static', options: Pick<CaptureOptions, 'viewport' | 'colorScheme' | 'screenshot'> & { maxPages?: number } = {}): Promise<number> {
  const directory = await prepareOutput(out ?? `exports/fixture-${Date.now()}`);
  const fixture = await startFixture(name); const controller = new AbortController();
  const stop = () => controller.abort(); process.once('SIGINT', stop); process.once('SIGTERM', stop);
  try {
    const capture = (options.maxPages ?? 1) > 1
      ? crawlSite(fixture.origin, directory, new FixtureTransport(fixture.origin, Budgets.parse({}), controller.signal), (url, staging, transport, signal) => capturePage(url, staging, { ...options, transport, signal }), options.maxPages!, controller.signal)
      : capturePage(fixture.origin, directory, { ...options, signal: controller.signal });
    const data = await capture.catch((error: unknown) => ({
      resources: [], findings: [], report: {
        status: 'failed', counts: { resources: 0, findings: 0 }, requests: [], unsupported: ['capture unavailable'],
        entries: [{ phase: 'capture', code: 'BROWSER_START_FAILED', severity: 'error', message: error instanceof Error ? error.message : 'Browser startup failed' }]
      } satisfies Report
    }));
    const { zipPath } = await exportCapture(directory, fixture.origin, { ...data, ...(options.viewport ? { viewport: options.viewport } : {}), ...(options.colorScheme ? { colorScheme: options.colorScheme } : {}) });
    console.log(JSON.stringify({ status: data.report.status, directory, zipPath, ...data.report.counts }, null, 2));
    return data.report.status === 'success' ? 0 : data.report.status === 'partial' ? 4 : 1;
  } finally { process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop); await fixture.close(); }
}
