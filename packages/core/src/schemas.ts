import { z } from 'zod';

export const Budgets = z.strictObject({
  timeMs: z.number().int().min(100).max(60000).default(30000),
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
  z.strictObject({ ...base, kind: z.literal('style'), color: z.string(), backgroundColor: z.string(), fontFamily: z.string(), fontSize: z.string(), fontWeight: z.string(), lineHeight: z.string(), tag: z.string().optional(), hasText: z.boolean().optional(), backdrop: z.string().optional(), occurrences: z.number().int().positive().optional(), area: z.number().nonnegative().optional(), letterSpacing: z.string().optional(), textTransform: z.string().optional(), borderRadius: z.string().optional(), boxShadow: z.string().optional() }),
  z.strictObject({ ...base, kind: z.literal('design-token'), name: z.string().max(200), value: z.string().max(400), tokenType: z.enum(['custom-property', 'breakpoint']), scope: z.string().max(120).optional(), source: z.string().max(500) }),
  z.strictObject({ ...base, kind: z.literal('link'), url: z.string(), text: z.string() }),
  z.strictObject({ ...base, kind: z.literal('structured-metadata'), openGraph: z.record(z.string(), z.string()), jsonLd: z.array(z.string()) })
]);
export const Diagnostic = z.strictObject({ phase: z.enum(['policy', 'capture', 'inspect', 'export']), code: z.string(), message: z.string(), severity: z.enum(['warning', 'error']) });
export const NetworkObservation = z.strictObject({ url: z.string(), method: z.string(), status: z.number().int().optional(), bytes: z.number().int().nonnegative(), outcome: z.enum(['received', 'blocked']) });
export const Diagnostics = z.strictObject({ status: z.enum(['success', 'partial', 'failed']), entries: z.array(Diagnostic), requests: z.array(NetworkObservation), unsupported: z.array(z.string()), counts: z.strictObject({ resources: z.number().int().nonnegative(), findings: z.number().int().nonnegative() }) });
export const PageSummary = z.strictObject({ url: z.string(), status: z.enum(['success', 'partial', 'failed']), resources: z.number().int().nonnegative(), findings: z.number().int().nonnegative() });
export const ExportManifest = z.strictObject({ schemaVersion: z.literal('1.3.0'), sourceUrl: z.string(), capturedAt: z.iso.datetime(), resources: z.array(Resource), findings: z.array(Finding), pages: z.array(PageSummary).max(5).optional(), files: z.array(SafePath) });
const Count = z.number().int().nonnegative();
export const SiteProfile = z.strictObject({
  profileVersion: z.literal('1.1.0'),
  about: z.string(),
  site: z.strictObject({ url: z.string(), host: z.string(), capturedAt: z.string(), status: z.enum(['success', 'partial', 'failed']), title: z.string(), description: z.string(), pagesCaptured: Count, viewport: z.enum(['desktop', 'mobile']).optional(), colorScheme: z.enum(['light', 'dark']).optional() }),
  identity: z.strictObject({
    openGraph: z.record(z.string(), z.string()),
    structuredData: z.array(z.strictObject({ type: z.string().optional(), name: z.string().optional(), url: z.string().optional(), logo: z.string().optional(), telephone: z.string().optional(), email: z.string().optional(), address: z.string().optional(), sameAs: z.array(z.string()) }))
  }),
  brand: z.strictObject({
    logoCandidates: z.array(z.strictObject({ basis: z.literal('inferred'), confidence: z.number(), evidence: z.array(z.string()), url: z.string(), alt: z.string(), localPath: z.string().optional() })),
    icons: z.array(z.strictObject({ url: z.string(), localPath: z.string().optional() })),
    colors: z.array(z.strictObject({ css: z.string(), hex: z.string().optional(), alpha: z.number(), asText: Count, asBackground: Count, total: Count })),
    paletteSummary: z.strictObject({ basis: z.literal('inferred'), background: z.string().optional(), text: z.string().optional(), note: z.string() }),
    typography: z.array(z.strictObject({ family: z.string(), uses: Count, styles: z.array(z.strictObject({ fontSize: z.string(), fontWeight: z.string(), lineHeight: z.string(), count: Count })), files: z.array(z.strictObject({ weight: z.string(), style: z.string(), url: z.string(), localPath: z.string().optional() })) }))
  }),
  content: z.strictObject({
    headlines: z.array(z.strictObject({ level: z.number().int(), text: z.string(), page: z.string().optional() })),
    sections: z.array(z.strictObject({ region: z.string(), blocks: z.array(z.string()) })),
    counts: z.strictObject({ blocks: Count, words: Count, hidden: Count, consentCandidates: Count })
  }),
  navigation: z.strictObject({
    internal: z.array(z.strictObject({ text: z.string(), url: z.string() })),
    external: z.array(z.strictObject({ text: z.string(), url: z.string() })),
    social: z.array(z.strictObject({ network: z.string(), text: z.string(), url: z.string(), basis: z.literal('inferred') })),
    contact: z.strictObject({ emails: z.array(z.string()), phones: z.array(z.string()) })
  }),
  design: z.strictObject({
    note: z.string(),
    palette: z.array(z.strictObject({
      hex: z.string(), rgb: z.tuple([z.number(), z.number(), z.number()]), hsl: z.tuple([z.number(), z.number(), z.number()]),
      share: z.number(), surfaceShare: z.number(), textShare: z.number(), asText: Count, asBackground: Count, roles: z.array(z.enum(['canvas', 'text', 'surface', 'accent', 'muted'])), basis: z.literal('inferred'), merged: Count
    })),
    contrast: z.array(z.strictObject({ foreground: z.string(), background: z.string(), ratio: z.number(), aa: z.boolean(), aaLarge: z.boolean(), aaa: z.boolean(), occurrences: Count })),
    typeScale: z.array(z.strictObject({ role: z.enum(['heading', 'text', 'interface']), tag: z.string(), family: z.string(), fontSize: z.string(), fontWeight: z.string(), lineHeight: z.string(), letterSpacing: z.string(), textTransform: z.string(), occurrences: Count, sample: z.string().optional() })),
    fontFaces: z.array(z.strictObject({ family: z.string(), weight: z.string(), style: z.string(), localPath: z.string(), format: z.string() })),
    shape: z.strictObject({ radii: z.array(z.strictObject({ value: z.string(), occurrences: Count })), shadows: z.array(z.strictObject({ value: z.string(), occurrences: Count })) }),
    tokens: z.array(z.strictObject({ name: z.string(), value: z.string(), tokenType: z.enum(['custom-property', 'breakpoint']), scope: z.string().optional(), source: z.string() })),
    accent: z.strictObject({ detected: z.boolean(), note: z.string() })
  }),
  media: z.array(z.strictObject({ id: z.string(), kind: z.enum(['image', 'svg', 'font', 'screenshot']), localPath: z.string(), url: z.string(), mimeType: z.string(), bytes: Count, sha256: z.string(), representation: z.enum(['original', 'sanitized', 'rendered']), alt: z.string().optional(), width: z.number().optional(), height: z.number().optional(), role: z.string().optional(), usedBy: Count })),
  pages: z.array(PageSummary),
  coverage: z.strictObject({
    status: z.enum(['success', 'partial', 'failed']), resources: Count, findings: Count,
    requestsObserved: Count, requestsBlocked: z.array(z.strictObject({ method: z.string(), url: z.string() })),
    warnings: z.array(z.strictObject({ code: z.string(), message: z.string() })), unsupported: z.array(z.string()),
    caveat: z.string()
  }),
  files: z.strictObject({ viewer: z.string(), manifest: z.string(), report: z.string(), brief: z.string(), plainText: z.string(), tokens: z.string(), tokensCss: z.string() }),
  rights: z.string()
});
export const contracts = { ExecutionPlan, Resource, Finding, ExportManifest, Diagnostics, SiteProfile };
export function jsonSchemas() { return Object.fromEntries(Object.entries(contracts).map(([name, schema]) => [name, z.toJSONSchema(schema)])); }
/** Diagnostics that disclose a safe transformation rather than missing content; they do not downgrade a capture to partial. */
export const INFORMATIONAL_CODES: ReadonlySet<string> = new Set(['SVG_SANITIZED']);
export function deriveStatus(entries: Array<{ severity: 'warning' | 'error'; code: string }>): 'success' | 'partial' | 'failed' {
  return entries.some(e => e.severity === 'error') ? 'failed' : entries.some(e => !INFORMATIONAL_CODES.has(e.code)) ? 'partial' : 'success';
}
export type Plan = z.infer<typeof ExecutionPlan>;
export type ResourceRecord = z.infer<typeof Resource>;
export type FindingRecord = z.infer<typeof Finding>;
export type Report = z.infer<typeof Diagnostics>;
export type PageRecord = z.infer<typeof PageSummary>;
export type SiteProfileRecord = z.infer<typeof SiteProfile>;
