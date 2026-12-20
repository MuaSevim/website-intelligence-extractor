# Export schema

`manifest.json` is canonical. The export contains runtime-generated JSON Schemas in `schemas.json`; manifest/report data is validated with strict Zod contracts before packaging.

## 1.1.0 (M2)

- Adds `svg`, `font`, `style`, `link`, and `structured-metadata` finding variants and responsive/pseudo/icon/Open Graph image roles.
- Resource `representation` distinguishes byte originals from sanitized SVG derivatives. Sanitized resources include `sourceSha256`; `sha256`, `bytes` and `localPath` describe the actual exported derivative.
- Fonts preserve downloaded bytes; family/weight/style declarations are observations, not inferred roles. Computed styles record actual sampled browser values. No primary-palette or brand-role inference is claimed.
- JSON-LD is inert serialized JSON text, with URL credential/query redaction. Invalid/truncated JSON-LD produces diagnostics.
- Resources retain separate URL records when their bytes deduplicate to one file. Findings reference resources by ID; every referenced file must exist in the ZIP.

Strict 1.0.0 consumers must explicitly upgrade to accept 1.1.0 and its new union members. No backward-compatible parser or migration is promised in the alpha. Traversal selectors ending in `:observation(n)` remain observation labels rather than executable CSS selectors.

## 1.2.0 (M3/M4)

- Adds optional per-usage viewport/color scheme, copy hidden/region/consent-candidate annotations, image dimensions/family and evidence-backed role hints. Consent candidates and logo candidates are heuristic classifications, not certainty claims.
- Optional screenshot resources have `purpose: "screenshot"` and `representation: "rendered"`; downloaded originals and sanitized SVG retain their earlier meanings.
- Optional `pages` summarizes up to five crawl pages. Copy repeated across pages retains all usages in a single finding. Resource observations retain source URLs but identical bytes share one local file.
- Crawl exports include `structure/pages.json`, `structure/navigation.json` and `copy/global.json`. Hidden/consent-candidate copy is additionally indexed in separate JSON files. `index.html` is a generated inert viewer, not source-site HTML.
- Strict versioned consumers must opt into 1.2.0. Schema migration tooling and a stable third-party plugin API remain release work; the alpha does not silently reinterpret older manifests.

## Compatibility policy (1.0 release track)

- `schemaVersion` is semver-like. **Patch**: documentation or non-structural clarification only. **Minor**: additive optional fields or new finding variants; strict consumers must opt in. **Major**: removals, renames or meaning changes.
- During 0.x alpha, minor bumps may contain breaking changes and no migration tooling exists; manifests of other versions are rejected, never silently reinterpreted.
- From 1.0.0, a minor bump will not break lenient consumers that ignore unknown fields/variants, and breaking changes will be listed in `CHANGELOG.md` with the schema major bump.
- Every export embeds its own JSON Schemas in `schemas.json`.

## Site profile 1.0.0 (`site-profile.json`)

A single self-describing file built from the manifest and report so AI agents and tools need not join several files. Validated with the `SiteProfile` schema embedded in `schemas.json`.

- Top level: `profileVersion`, `about`, `site`, `identity`, `brand`, `content`, `navigation`, `media`, `pages`, `coverage`, `files`, `rights`.
- **Observed vs inferred:** colors, type, copy, links and media are observations. Anything labelled `basis: "inferred"` (logo candidates, palette summary, social-network classification) is a heuristic with evidence — treat as a hypothesis.
- **Coverage first:** `coverage.status`, `requestsBlocked`, `warnings` and `unsupported` describe what is missing. `success` means finished within declared limits, never whole-site coverage.
- Asset files are referenced by relative `localPath` inside the export. Versioning follows the compatibility policy above; adding optional fields is a minor bump.
