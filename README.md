# Website Intelligence Extractor

[![CI](https://github.com/MuaSevim/website-intelligence-extractor/actions/workflows/ci.yml/badge.svg)](https://github.com/MuaSevim/website-intelligence-extractor/actions/workflows/ci.yml)

A TypeScript CLI that observes Chromium and exports an explainable asset inventory: original binaries where safe, provenance, structured findings, diagnostics and a verified ZIP.

**Unreleased alpha. URL capture requires Docker Desktop in Linux-container mode and a locally built isolation image.** Chromium runs with no network interface; a host-side broker validates and pins destinations. Unsupported environments fail closed. This is an inventory tool, not a runnable website mirror. Owned-fixture isolation tests have passed; no third-party site compatibility is claimed from those tests.

## Current features (M0–M4 alpha)

- Disposable sandboxed Chromium; bounded requests, bytes, runtime, DOM traversal and scrolling.
- Signature-identified PNG/JPEG/GIF/WebP/AVIF images, HTTP(S) `srcset`/`picture` references, bounded lazy-image discovery, CSS backgrounds and pseudo-element images.
- Linked CSS parsing, `@font-face` references and original font files; computed color and typography samples.
- Inline/external SVG rebuilt into a passive allowlisted subset. Original SVG is not exported; source and sanitized hashes distinguish the transformation.
- Visible headings/copy, links, favicon references, title/description, Open Graph and inert JSON-LD.
- SHA-256 deduplication, versioned manifest and JSON schemas, provenance, partial-failure reports, export directory and verified ZIP.
- Self-authored static, React SPA, CSS-heavy and blocked-resource fixtures with measured acceptance checks.
- Nested open Shadow DOM, mobile/dark options, bounded SVG symbol/use reconstruction, logo-candidate evidence, hidden/region/consent-candidate copy annotations and responsive groups.
- Searchable inert offline viewer, optional viewport screenshots, and same-origin robots/sitemap-aware crawling with shared copy/asset deduplication.

## Windows setup (PowerShell)

Install Node.js **22.14 or newer** and **pnpm 12.14.0** using your preferred supported installation method. No global tool installation is performed by this project.

```powershell
git clone https://github.com/MuaSevim/website-intelligence-extractor.git
cd website-intelligence-extractor
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm build
pnpm typecheck
pnpm lint
pnpm test
```

Build generates the owned React browser bundle and geometric test font. Run it before tests or source-mode fixture capture. On Linux, use `pnpm exec playwright install --with-deps chromium` to provision required browser libraries. Chromium's process sandbox remains enabled.

## Run an owned fixture

```powershell
node dist/apps/cli/src/index.js --help
node dist/apps/cli/src/index.js --version
node dist/apps/cli/src/index.js --fixture --out exports/static-demo
node dist/apps/cli/src/index.js --fixture --fixture-name spa --out exports/react-demo
node dist/apps/cli/src/index.js --fixture --fixture-name css-heavy --out exports/css-demo
```

Each command starts and closes its own loopback fixture server and browser. Choose a new output directory each time; existing directories/ZIPs are never overwritten. Omit `--out` for a timestamped destination. `pnpm dev --fixture` runs source mode after building fixture assets. `pnpm fixture` serves the static fixture for manual inspection; Ctrl+C stops it.

## Capture a website you are authorized to inspect

Start Docker Desktop using Linux containers, then build and verify the isolation image from this checkout:

```powershell
pnpm isolation:build
pnpm test:isolation
node dist/apps/cli/src/index.js --doctor
node dist/apps/cli/src/index.js https://your-authorized-site.com --out exports/site-capture
```

Replace the example URL with your actual authorized target. The first image build downloads Linux dependencies and Chromium and can take several minutes. Subsequent builds cache those layers. URL capture always uses a non-root, network-none container; there is no native-browser fallback. Loopback/private targets remain prohibited outside the bundled fixture tests. See [network isolation](docs/NETWORK_ISOLATION.md) for the boundary and verification status.

Use `--viewport mobile --color-scheme dark` for a mobile/dark observation. The `semantics` fixture exercises nested open Shadow DOM, SVG symbols, copy annotations and logo-candidate evidence:

```powershell
node dist/apps/cli/src/index.js --fixture --fixture-name semantics --viewport mobile --color-scheme dark
```

Add `--screenshot` to include a viewport PNG reference. To opt into a crawl (maximum five pages):

```powershell
node dist/apps/cli/src/index.js --fixture --fixture-name crawl --scope site --max-pages 3 --out exports/crawl-demo
node dist/apps/cli/src/index.js https://your-authorized-site.com --scope site --max-pages 3 --out exports/site-inventory
```

Crawling checks robots.txt, uses same-origin URL-set sitemaps and observed links, serializes requests with at least a one-second interval (or the site's longer crawl-delay), and stops after failure/protection or a 90-second deadline. Query/action URLs, nested sitemap indexes and cross-origin crawl assets are skipped. A remaining page queue or skipped requested resource is reported as partial, not complete coverage. Single-page capture can observe allowed public CDN resources.

An export includes `index.html` (searchable offline viewer), `manifest.json`, `report.json`, `report.md`, `README.md`, `LEGAL-NOTICE.md`, `schemas.json`, `copy/text-flat.txt`, assets under `media/`, and a sibling `.zip`. Open `index.html` after extraction to browse the inventory. Findings remain in the manifest; color/typography observations are not yet a standalone design-token system.

Exit codes: **0** successful operation within declared scope, **1** runtime/output failure, **2** invalid arguments, **3** policy denial, **4** partial capture. `--fixture-name blocked` intentionally demonstrates exit 4. Success never means exhaustive website coverage. Failed outputs may remain for inspection.

## Local npm alpha verification

The **root package** is the CLI distribution; workspace packages stay private. The candidate version is `0.3.0-alpha.0`. No npm release or package-name availability is claimed.

```powershell
pnpm build
npm pack --dry-run
pnpm test:package
```

`test:package` checks the exact package allowlist, creates a local tarball, installs it into a separate consumer under ignored `artifacts/`, invokes its actual `site-extract` executable, checks exit codes, and captures all three owned fixtures. It does not publish. Browser installation is explicit; there is no browser-downloading postinstall hook.

The package contains compiled runtime modules, bundled fixture assets, package metadata, README, MIT license and third-party notices. Tests, TypeScript sources, source maps, build tooling, exports and development artifacts are excluded. Generated `dist/` files are included only in npm, never Git.

## Limits and safety

- Public URLs require the isolation runtime; private destinations fail closed in the broker. There is no general `--allow-private`, authentication mode, CAPTCHA bypass or arbitrary clicking.
- One page; up to 1,800 px scrolling; 2,000 elements per bounded inspection pass; 100 requests; four concurrent HTTP fetches; 1 MB per response; 10 MB aggregate responses; 20 MB uncompressed export. Capture deadline is 15 seconds, browser launch has a separate 15-second timeout, and HTTP operations have five-second deadlines.
- ZIP assembly and captured bodies use bounded memory; this is not a streaming large-site exporter.
- PNG/JPEG/GIF/WebP/AVIF signatures are recognized, with byte originals preserved. SVG symbol/use reconstruction is bounded and cycle-checked; arbitrary cross-file dependency graphs and style-dependent reconstruction remain limited. Data/blob responsive sources, nested CSS imports and closed Shadow DOM are unsupported. SVG removal produces partial diagnostics.
- Supplemental asset redirects are skipped with diagnostics. The broker pins validated addresses to prevent re-resolution at connection time, and container networking blocks browser background egress; these are separate controls from Playwright routing. Independent security review and broader real-site compatibility checks remain release work.
- CSS/font observations do not imply usage by every element, brand roles, asset licenses or permission to redistribute. Third-party resources retain their own rights.
- GitHub CI is configured for Windows/Linux/macOS and Node 22.14/24, plus a Linux Docker isolation job. Local verification is on Windows with Docker Desktop Linux containers; hosted CI results must be checked after pushing.

## Roadmap and contributing

- **M0/M1:** workspace, schemas, fail-closed policy, real browser capture and ZIP — delivered.
- **M2:** responsive/CSS/font/SVG/metadata observations and owned fixture recall checks — delivered within the limits above.
- **M3:** bounded SVG reconstruction, open Shadow DOM, mobile/dark options and evidence-backed asset semantics — fixture verified, with complex dependency graphs and perceptual clustering still limited/deferred.
- **M4:** inert viewer, optional viewport screenshot, bounded robots-aware crawl, site summaries and shared copy/asset dedupe — owned-fixture verified.
- **M5 release gates:** hosted cross-platform/isolation CI, independent security review, broader real-site compatibility, stable public plugin contracts and explicit approval before npm publication. This is a tested alpha, not a completed v1 release.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [PROGRESS.md](PROGRESS.md), [schema changes](docs/SCHEMA.md), and [the detailed roadmap](docs/ROADMAP_AND_TESTS.md), [extension contracts](docs/PLUGIN_CONTRACTS.md), [changelog](CHANGELOG.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## License

MIT — Copyright (c) 2026 Muhammed Sevim. See [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The tool's license does not grant rights to third-party assets it may observe.
