# Technical Architecture

## Pipeline

0. **Preflight:** URL parsing/allowlist, budgets, robots policy for crawl, network egress restrictions.
1. **Execution:** Playwright Chromium context; capture responses, request failures, navigations, frames; wait for rendering; bounded scroll.
2. **Inspection:** DOM including open Shadow DOM; computed styles and pseudo-elements; intercepted stylesheets; SVG structure; metadata.
3. **Analysis:** extractors produce typed findings; relationship building, classification, logo scoring and variant grouping.
4. **Normalization:** safe filename assignment, format sniffing, SHA-256 dedupe, canonical asset directory, structured copy.
5. **Packaging:** write JSON/Markdown, static viewer if enabled, validate references, ZIP via streaming.
6. **Report:** counts, coverage for known tests, missing types, inaccessible assets, skipped requests and failure reasons.

## Suggested workspace (logical modules)
```
apps/cli/
packages/core/       # types, schema, policy, orchestration, FindingStore
packages/browser/    # Playwright, ResourceRegistry, page snapshots
packages/extractors/ # images, SVG, CSS, font, copy, metadata, brand
packages/exporter/   # normalization, file store, manifests, archive
packages/viewer/     # later standalone generated UI
fixtures/            # static, React, Next, CSS background, SVG, hostile
```
Do not publish individual internal packages at first. Avoid premature architecture fragmentation: one package with these module boundaries is acceptable for the first commit if it accelerates tested delivery.

## Critical abstractions
- `ExecutionPlan`: validated URL, budgets, feature toggles, user-specified scope.
- `ResourceRegistry`: normalized request/response observations; bounded captured bodies streamed to staging files; no sensitive headers or credential export.
- `PageSnapshot`: URL, timestamp, viewport, DOM discovery records, computed style samples, loaded fonts and metadata.
- `FindingStore`: typed records with provenance and relationships; dedupe by canonical key or hash, preserving all usages.
- `ExportManifest`: versioned validated manifest referencing only files actually written.
- `Diagnostics`: structured warnings/errors with phases and counts.

## Suggested interfaces
```ts
export type DiscoveryMethod =
  | 'network' | 'dom' | 'css-rule' | 'computed-style'
  | 'pseudo-element' | 'metadata' | 'framework-adapter';

export interface SourceUsage {
  pageUrl: string;
  selector?: string;
  discovery: DiscoveryMethod;
  viewportId?: string;
}

export interface Finding {
  id: string;
  kind: 'image' | 'svg' | 'font' | 'copy' | 'color' | 'link' | 'metadata';
  usages: SourceUsage[];
  observed: Record<string, unknown>;
  inferredRoles?: Array<{ role: string; confidence: number; evidence: string[] }>;
}

export interface Extractor {
  id: string;
  extract(ctx: Readonly<ExtractionContext>): Promise<ExtractionResult>;
}
```
Refine with Zod and granular discriminated unions. Avoid arbitrary unknown fields in the published schema.

## Capture mechanics
1. Set up request listeners *before* navigation, register every redirect and subrequest in policy.
2. Prefer a Playwright-pinned Chromium; allow a compatible installed Chrome only through explicit config. No `--no-sandbox` by default.
3. Fresh profile/context each run; permissions denied; service workers blocked for deterministic capture; no downloads, popups, authentication.
4. Wait for document readiness + bounded DOM stability and fonts, not `networkidle` alone.
5. Enumerate `document.images`, `<picture>`, `srcset`, `<svg>`, `<link rel=icon>`, CSS backgrounds/images, `mask-image`, pseudo-elements, video posters, manifest assets, OG images, `@font-face` and stylesheets.
6. Use resource registry network bodies for cross-origin CSS; `document.styleSheets[].cssRules` may be inaccessible due to CORS.
7. Step scroll at most configured distance/time and revisit style/DOM discovery. Set clear stop conditions to avoid infinite loops.
8. Iterate relevant frames under the applicable browser/API security boundaries; external embeds get metadata rather than arbitrary cloned content.
9. Close resources deterministically, handle cancellation/interrupts, write report even on partial success.

## Extractor specifics
### Images
Resolve DOM and CSS URLs against the relevant document/stylesheet base; handle `srcset`, `image-set()`, data URIs, blob URLs where accessible, `currentSrc`, mask URLs and responsive variants. SHA-256 dedupe exact bytes; optional perceptual grouping should never discard unique originals.

### SVG
Handle external .svg, inline `<svg>`, `<symbol>`, `<use>` references (internal/external), URL-encoded data images and defs. Standalone reconstructed SVG must preserve relevant viewBox, referenced gradients/masks/clipPaths and safe styling. Sanitize script/event handlers/external active refs. Set maximum reference depth and detect cycles.

### Fonts
Parse @font-face and network font bodies; group by family, weight, style, unicode-range; track actual computed usage vs declarations. Record recognizable license metadata if feasible; do not assume permission to redistribute.

### Colors and typography
Extract CSS custom properties, computed foreground/background/border colors, gradient stops and semantic context. Use area-weighted clustering for primary palette estimates. Sample heading levels and common text roles. Distinguish exact observed values from inferred roles.

### Copy
Walk semantic regions (`header`, `nav`, `main`, `section`, `article`, `aside`, `footer`) and ordered text nodes while suppressing structural duplication. Include headings H1–H6, aria labels, placeholders, alt text, CSS generated content, links and CTAs. Record hidden/screen-reader-only status; segregate consent/CMP overlays. No OCR required in MVP.

### Logos
Rank logo candidates using header/footer placement, link to home, alt/title/class/filename, SVG vs raster, Organization JSON-LD, dimensions and repeated use. Include confidence and evidence; do not silently pick one guess.

## Concurrency & efficiency
- Per-run concurrency caps: network responses can be observed concurrently, but download/analysis queues must be bounded.
- Store bodies directly to temporary files rather than buffering every binary into RAM.
- Enforce per-asset, cumulative, page-count and wall-clock limits.
- Avoid quadratic DOM scans; limit nodes/elements analyzed per page; batch selectors in browser context.
- Prefer deterministic output ordering for testability.

## Output implementation
- Keep a canonical asset file store; organize human-friendly paths by role only when distinct aliases/reference metadata add value.
- Safe filenames: slug + hash; trust MIME sniffing, not URL extensions; reject traversal and unsafe Windows names.
- Generate README, report JSON/Markdown and manifest; validate every local path before ZIP creation.
- Offline viewer is optional P1 and must use sanitized, inert data with strict CSP.
