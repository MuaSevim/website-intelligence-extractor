# Export schema

`manifest.json` is canonical. The export contains runtime-generated JSON Schemas in `schemas.json`; manifest/report data is validated with strict Zod contracts before packaging.

## 1.1.0 (M2)

- Adds `svg`, `font`, `style`, `link`, and `structured-metadata` finding variants and responsive/pseudo/icon/Open Graph image roles.
- Resource `representation` distinguishes byte originals from sanitized SVG derivatives. Sanitized resources include `sourceSha256`; `sha256`, `bytes` and `localPath` describe the actual exported derivative.
- Fonts preserve downloaded bytes; family/weight/style declarations are observations, not inferred roles. Computed styles record actual sampled browser values. No primary-palette or brand-role inference is claimed.
- JSON-LD is inert serialized JSON text, with URL credential/query redaction. Invalid/truncated JSON-LD produces diagnostics.
- Resources retain separate URL records when their bytes deduplicate to one file. Findings reference resources by ID; every referenced file must exist in the ZIP.

Strict 1.0.0 consumers must explicitly upgrade to accept 1.1.0 and its new union members. No backward-compatible parser or migration is promised in the alpha. Traversal selectors ending in `:observation(n)` remain observation labels rather than executable CSS selectors.
