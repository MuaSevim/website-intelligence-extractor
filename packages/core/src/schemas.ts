import { z } from 'zod';

export const Budgets = z.strictObject({
  timeMs: z.number().int().min(100).max(60000).default(15000),
  maxResponseBytes: z.number().int().positive().max(10000000).default(1000000),
  maxTotalBytes: z.number().int().positive().max(50000000).default(10000000),
  maxRequests: z.number().int().positive().max(500).default(100),
  maxNodes: z.number().int().positive().max(20000).default(2000),
  maxPages: z.literal(1).default(1), maxScroll: z.number().int().min(0).max(3000).default(1800)
});
export const ExecutionPlan = z.strictObject({ url: z.url(), policy: z.enum(['public', 'owned-fixture']), budgets: Budgets });
export const Usage = z.strictObject({ pageUrl: z.string(), selector: z.string().max(500).optional(), viewport: z.enum(['desktop', 'mobile']).optional(), colorScheme: z.enum(['light', 'dark']).optional(), discovery: z.enum(['network', 'dom', 'computed-style', 'metadata']) });
export const SafePath = z.string().max(240).regex(/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[a-z0-9]+$/).refine(p => !p.split('/').some(s => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s)));
export const Resource = z.strictObject({ id: z.string(), url: z.string(), mimeType: z.string(), bytes: z.number().int().nonnegative(), sha256: z.string().regex(/^[a-f0-9]{64}$/), localPath: SafePath, purpose: z.literal('screenshot').optional(), representation: z.enum(['original', 'sanitized', 'rendered']).default('original'), sourceSha256: z.string().regex(/^[a-f0-9]{64}$/).optional() });
const base = { id: z.string(), usages: z.array(Usage).min(1), roleHints: z.array(z.strictObject({ role: z.string(), confidence: z.number().min(0).max(1), evidence: z.array(z.string()).min(1) })).optional() };
export const Finding = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('copy'), text: z.string(), tag: z.string(), hidden: z.boolean().optional(), region: z.string().optional(), consentCandidate: z.boolean().optional(), headingLevel: z.number().int().min(1).max(6).optional() }),
  z.strictObject({ ...base, kind: z.literal('image'), url: z.string(), alt: z.string(), width: z.number().nonnegative().optional(), height: z.number().nonnegative().optional(), family: z.string().optional(), role: z.enum(['image', 'background', 'responsive', 'pseudo', 'icon', 'open-graph']), resourceId: z.string().optional() }),
  z.strictObject({ ...base, kind: z.literal('metadata'), title: z.string(), description: z.string() }),
  z.strictObject({ ...base, kind: z.literal('svg'), resourceId: z.string() }),
  z.strictObject({ ...base, kind: z.literal('font'), url: z.string(), family: z.string(), weight: z.string(), style: z.string(), resourceId: z.string().optional() }),
  z.strictObject({ ...base, kind: z.literal('style'), color: z.string(), backgroundColor: z.string(), fontFamily: z.string(), fontSize: z.string(), fontWeight: z.string(), lineHeight: z.string() }),
  z.strictObject({ ...base, kind: z.literal('link'), url: z.string(), text: z.string() }),
  z.strictObject({ ...base, kind: z.literal('structured-metadata'), openGraph: z.record(z.string(), z.string()), jsonLd: z.array(z.string()) })
]);
export const Diagnostic = z.strictObject({ phase: z.enum(['policy', 'capture', 'inspect', 'export']), code: z.string(), message: z.string(), severity: z.enum(['warning', 'error']) });
export const NetworkObservation = z.strictObject({ url: z.string(), method: z.string(), status: z.number().int().optional(), bytes: z.number().int().nonnegative(), outcome: z.enum(['received', 'blocked']) });
export const Diagnostics = z.strictObject({ status: z.enum(['success', 'partial', 'failed']), entries: z.array(Diagnostic), requests: z.array(NetworkObservation), unsupported: z.array(z.string()), counts: z.strictObject({ resources: z.number().int().nonnegative(), findings: z.number().int().nonnegative() }) });
export const PageSummary = z.strictObject({ url: z.string(), status: z.enum(['success', 'partial', 'failed']), resources: z.number().int().nonnegative(), findings: z.number().int().nonnegative() });
export const ExportManifest = z.strictObject({ schemaVersion: z.literal('1.2.0'), sourceUrl: z.string(), capturedAt: z.iso.datetime(), resources: z.array(Resource), findings: z.array(Finding), pages: z.array(PageSummary).max(5).optional(), files: z.array(SafePath) });
export const contracts = { ExecutionPlan, Resource, Finding, ExportManifest, Diagnostics };
export function jsonSchemas() { return Object.fromEntries(Object.entries(contracts).map(([name, schema]) => [name, z.toJSONSchema(schema)])); }
export type Plan = z.infer<typeof ExecutionPlan>;
export type ResourceRecord = z.infer<typeof Resource>;
export type FindingRecord = z.infer<typeof Finding>;
export type Report = z.infer<typeof Diagnostics>;
export type PageRecord = z.infer<typeof PageSummary>;
