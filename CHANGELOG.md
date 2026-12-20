# Changelog

Format follows Keep a Changelog; versions follow SemVer. Export schema versions are tracked separately in `docs/SCHEMA.md`.

## [0.4.0-alpha.0] — 2026-12-20
### Added
- **Control-center viewer** (`index.html`): Overview, Brand (palette swatches, typography, logo candidates), Content (outline, region/hidden/consent filters), Media gallery with detail panel, Navigation & contact, plain-language Coverage, raw Explorer. Light/dark, responsive, keyboard friendly, offline, strict CSP (still no network, inert text rendering, validated hrefs/colors/paths).
- **`site-profile.json`**: one self-describing file for AI and tools (identity, brand, content, navigation, media, coverage); observed facts separated from `basis: "inferred"` guesses. New `SiteProfile` JSON Schema in `schemas.json`.
- **`brief.md`**: readable summary for documents and clients.
- Inline `data:` images are decoded and stored like any asset (manifest keeps a compact descriptor instead of the base64 payload); empty `data:,` icons are dropped.

### Fixed
- Blocked/skipped request diagnostics now say *which* request and *why* (fixed vocabulary; the worker never receives raw error text).
- Capture status: disclosed SVG sanitization no longer turns an otherwise complete capture into `partial`.

## [0.3.1-alpha.0] — 2026-12-20
### Fixed
- Public broker rejected every request beyond four concurrent ones ("concurrency budget exceeded"), so real pages lost scripts, styles and fonts and often rendered no copy. Requests now queue behind the same four-connection ceiling. Found by the first real-site capture; regression test added.

## [0.3.0-alpha.0] — 2026-12-20 (npm tag `alpha`)
### Added
- Docker network-none isolation worker with pinned-IP host broker for public URL capture (fails closed when unavailable).
- M3 asset semantics: SVG symbol/use reconstruction, open Shadow DOM, mobile/dark capture, logo-candidate evidence, responsive families, copy region/hidden/consent annotations, content-deduplicated filenames.
- M4: inert searchable offline viewer, optional screenshots, bounded same-origin robots/sitemap-aware crawl (up to 5 pages).
- Export schema 1.2.0.
- Release docs: compatibility policy, extension contracts, code of conduct, manual release workflow.

### Known limitations
- Alpha: no npm publication has been made. Third-party site compatibility is not claimed.
- Nested sitemap indexes, data/blob srcset, closed shadow roots and perceptual clustering are deferred.

## 0.2.0-alpha.0
- M2 owned-fixture coverage; npm alpha packaging and CI.

## 0.1.0
- M0/M1: workspace, strict schemas, URL policy, first sandboxed capture and verified ZIP.
