import { Budgets, type Report } from '../../../packages/core/src/schemas.js';
import { parseTarget, PolicyError } from '../../../packages/core/src/policy.js';
import { PublicTransport, resolvePublic } from '../../../packages/browser/src/network.js';
import { isolationStatus, runIsolated } from '../../../packages/browser/src/isolation.js';
import { prepareOutput, exportCapture } from '../../../packages/exporter/src/export.js';
import { crawlSite } from '../../../packages/core/src/crawl.js';

export async function runPublic(input: string, out?: string, options: { viewport?: 'desktop' | 'mobile'; colorScheme?: 'light' | 'dark'; maxPages?: number; screenshot?: boolean } = {}) {
  const target = parseTarget(input);
  // Preflight does not authorize a later socket: the broker resolves and validates every request again.
  try { await resolvePublic(target.href); } catch { throw new PolicyError('Target DNS/address/port policy denied capture'); }
  const status = await isolationStatus(); if (!status.available) throw new PolicyError(status.message);
  const directory = await prepareOutput(out ?? `exports/capture-${Date.now()}`);
  const controller = new AbortController(); const abort = () => controller.abort();
  process.once('SIGINT', abort); process.once('SIGTERM', abort);
  try {
    const transport = new PublicTransport(Budgets.parse({}), controller.signal);
    const capture = (options.maxPages ?? 1) > 1
      ? crawlSite(target.href, directory, transport, (url, staging, scoped, signal) => runIsolated(url, staging, scoped, { ...options, signal }), options.maxPages!, controller.signal)
      : runIsolated(target.href, directory, transport, { ...options, signal: controller.signal });
    const result = await capture.catch((error: unknown) => ({
      resources: [], findings: [], report: {
        status: 'failed', counts: { resources: 0, findings: 0 }, requests: [], unsupported: ['capture did not complete'],
        entries: [{ phase: 'capture', code: 'ISOLATED_CAPTURE_FAILED', severity: 'error', message: error instanceof Error ? error.message.slice(0, 4000) : 'Isolated capture failed' }]
      } satisfies Report
    }));
    const { zipPath } = await exportCapture(directory, target.href, { ...result, ...(options.viewport ? { viewport: options.viewport } : {}), ...(options.colorScheme ? { colorScheme: options.colorScheme } : {}) });
    console.log(JSON.stringify({ status: result.report.status, directory, zipPath, ...result.report.counts }, null, 2));
    return result.report.status === 'success' ? 0 : result.report.status === 'partial' ? 4 : 1;
  } finally { controller.abort(); process.removeListener('SIGINT', abort); process.removeListener('SIGTERM', abort); }
}
