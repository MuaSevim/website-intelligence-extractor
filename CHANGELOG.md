# Changelog

Format follows Keep a Changelog; versions follow SemVer. Export schema versions are tracked separately in `docs/SCHEMA.md`.

## [0.5.0-alpha.0] — 2026-12-20
### Added
- **Design board** (first tab of the control center), built like a brand guideline: design-DNA summary beside the screenshot; palette ribbon and swatches sized by real use (backgrounds by screen area, text by size and frequency, near-duplicates merged) with inferred roles (canvas, text, surface, accent, muted) and an honest "no accent: monochrome" result; **WCAG contrast of text on its actual backdrop**; type scale **set in the site's own captured font files**; corner-radius and shadow specimens; the site's own CSS variables and width breakpoints; logo candidates on the site's own background; imagery strip; one-click copy of CSS variables, Tailwind theme, token JSON and an AI prompt.
- **`design-tokens.json`** (W3C design-token format) and **`tokens.css`** in every export.
- **`site-profile.json` 1.1.0**: new `design` section (palette with shares and roles, contrast pairs, type scale, font faces, radii and shadows, site tokens, accent note).
- **Manifest schema 1.3.0**: richer `style` findings (element tag, text/no text, occurrences, covered area, effective backdrop, letter-spacing, text-transform, border radius, box shadow) and a new `design-token` finding (CSS custom properties and breakpoints read from stylesheets).
- **Logo evidence for inline SVGs** (header/nav placement, link to the home page, label or class naming the brand): wordmarks are now found.
- New owned `brand` fixture (`--fixture --fixture-name brand`) that exercises every design extractor.
- `docs/THESIS.md`: full spacex.com case study. `scripts/capture-figures.mjs`: renders documentation screenshots from any export.

### Changed
- Viewer redesigned (sidebar layout, hairline rules, one accent, light/dark, mobile). Tabs: Design, Content, Media, Structure, Coverage, Raw data. CSP now allows `font-src 'self'` so stored fonts can be shown; scripts, network and inline handlers remain forbidden.
- Default capture deadline is 30 s (was 15 s; maximum still 60 s).

### Fixed
- **Heavy pages no longer fail outright.** If `load` does not fire in time the capture continues with what rendered and records `PAGE_LOAD_SLOW` (status `partial`). Found on nasa.gov: 49 files fetched, 0 findings kept.
- **Aggregate download budget.** Bytes of rejected oversized files (videos) were charged against the 10 MB total, starving font downloads (SpaceX fonts stored: 2 to 9).
- Skipped-request messages distinguish "file larger than 1 MB" from "total download limit used up".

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
