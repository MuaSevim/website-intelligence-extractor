# Product Requirements Document (PRD)

## 1. Product
Working name: **Website Intelligence Extractor**. Published npm package name is undecided. Local-first, OSS developer CLI that takes a URL and produces a categorized and navigable inventory of browser-observable website resources.

### Primary journey
1. `site-extract https://example.com` (local CLI while developing; eventual `npx <name> URL`).
2. Validate destination and safety policy.
3. Launch isolated Chromium, render page, collect network traffic, walk DOM/CSS and optionally step-scroll.
4. Extract content and assets with source associations.
5. Normalize, classify, dedupe, package.
6. Return an export folder + ZIP, summary, and explicit coverage warnings.

### Who benefits
Developers auditing assets; agencies migrating authorized client sites; designers researching design systems; maintainers documenting website changes; AI coding agents consuming structured data.

## 2. Requirements, prioritized

### P0 — MVP (must have)
- Single publicly accessible http(s) page, bounded runtime, clear user-facing errors.
- Network response registry; DOM capture; CSS background URLs; images and srcset; inline and linked SVG; favicon links; fonts and @font-face references; computed colors and typography samples.
- Text hierarchy (semantic sections, headings, paragraphs, nav, footer), visible/hidden flags, CTAs and links.
- Download eligible public assets with limits; classify reliably known sources; lossless original byte retention.
- Stable, versioned JSON manifest with source provenance; ZIP + readable README + extraction report.
- Safe filenames, hashes, deduplication, resource budgets and isolation.
- Tests using static, JS SPA, and CSS-heavy local fixtures.

### P1 — polished v0.2/v0.3
- Step scrolling for lazy assets; desktop and mobile viewports; color scheme variant.
- `<use>` SVG sprite reconstruction including nested defs; open Shadow DOM traversal; cross-origin stylesheet content parsing via intercepted network bodies.
- Brand logo candidate ranking and evidence; image variant grouping; color palette clustering in perceptual space; section identification.
- Static offline asset explorer (sanitized, strict CSP, no target JS).
- Screenshots and coverage scores measured on controlled fixtures.

### P2 — v0.4/v1.0
- Sitemap-assisted multi-page crawl with robots.txt, budgets and backoff.
- Shared layout copy de-duplication and per-page export.
- Framework adapter hints (Next/Nuxt/Astro/WordPress/etc.), tech fingerprints.
- Stable plugin interface and schema migrations, OS CI matrix, comprehensive documentation.

### P3 — future
- Optional interactions for non-mutating accordions/tabs, animation metadata, Lottie, content diffing, MCP interface, design token integrations.
- Authenticated captures only as a distinct, explicit authorized feature with additional data protection design.

## 3. Operational principles
- A captured response is not necessarily a *used* asset. Distinguish observed requests, DOM references and actual usages.
- Fonts/images/SVGs can have multiple variants. Hash bytes exactly; group visually similar variants without deleting them.
- Separate observed values from inferred roles; attach evidence to inferred classifications.
- No claim of exhaustive extraction; inaccessible/blocked resources get explicit diagnostics.
- Prefer feature detection to assumptions about a site's frontend framework.

## 4. Export structure (version 1)
```
example-com_YYYY-MM-DD_HHMMSS/
├── README.md
├── manifest.json
├── report.json
├── report.md
├── LEGAL-NOTICE.md
├── index.html                    # P1 viewer
├── brand/
│   ├── logos/                   # ranked candidates, derived aliases/metadata
│   ├── favicons/
│   ├── palette.json
│   ├── palette.css
│   ├── typography.json
│   └── tokens.json
├── media/
│   ├── images/
│   ├── backgrounds/             # roles/aliases; don't duplicate same binary unnecessarily
│   ├── icons/
│   ├── fonts/
│   └── animations/              # later/opt-in
├── copy/
│   ├── global/
│   ├── pages/
│   ├── text-flat.md
│   ├── ctas-and-links.json
│   ├── microcopy.json
│   └── forms.json
├── structure/
│   ├── pages.json
│   ├── sections.json
│   └── relationships.json
├── reference/
│   └── screenshots/
├── meta/
│   ├── open-graph.json
│   ├── site-manifest.json
│   └── tech-stack.json
└── extraction-manifest.json      # compatibility alias/index if useful
```
Not every optional file must exist in v0.1; missing modules must be declared in `report.json`. The master `manifest.json` is canonical; if an additional extraction-manifest is present, it must be derived consistently, not divergent.

### Asset naming
`descriptive-slug-<size-optional>-<short-hash>.<sniffed-extension>`; preserve original URL as provenance, never as an unchecked local path.

## 5. Illustrative finding schema
```
{
  "schemaVersion": "1.0.0",
  "id": "asset_0042",
  "kind": "image",
  "roleHints": [{"role":"hero-background","confidence":0.92,"evidence":["computed-style", "main .hero"]}],
  "mimeType": "image/webp",
  "sha256": "<full hash>",
  "localPath": "media/images/hero-a1b2c3d4.webp",
  "sources": [{"url":"https://example.com/img/hero.webp", "redacted":true}],
  "usages": [{"page":"https://example.com/", "selector":"main .hero", "discovery":"computed-style", "viewport":"desktop"}]
}
```
Define runtime Zod contracts and exported JSON Schemas prior to wide extractor implementation. Evidence fields should store facts; scores only for inferential claims.

## 6. CLI contract (proposed, not yet implemented)
```
site-extract <url> [--out <folder>] [--mode quick|standard|deep]
             [--only images,svg,fonts,copy,colors,...]
             [--viewports desktop,mobile]
             [--format zip|directory|json]
             [--max-pages N] [--max-total-mb N]
```
`--scope site`, `--allow-private` and `--auth` are deferred or safety-gated; no implicit private network access.

## 7. Success criteria
For controlled fixture sites: >=95% declared test-asset recall, >=98% eligible copy recall, 100% referential integrity of manifest and output paths, no public-mode private-address leaks in hostile tests, reproducible successful ZIP read/validate. These are acceptance targets, not claims about the open web.
