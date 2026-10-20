# Website Intelligence Extractor

[![CI](https://github.com/MuaSevim/website-intelligence-extractor/actions/workflows/ci.yml/badge.svg)](https://github.com/MuaSevim/website-intelligence-extractor/actions/workflows/ci.yml)

A TypeScript CLI that observes Chromium and exports an explainable asset inventory: original binaries where safe, provenance, structured findings, diagnostics and a verified ZIP.

**Unreleased alpha — owned fixtures only. Arbitrary public URL extraction is disabled.** Browser routing does not provide the network isolation needed to safely open arbitrary sites. This is an inventory tool, not a runnable website mirror.

## Current features (M0–M2)

- Disposable sandboxed Chromium; bounded requests, bytes, runtime, DOM traversal and scrolling.
- PNG images, HTTP(S) `srcset`/`picture` references, bounded lazy-image discovery, CSS backgrounds and pseudo-element images.
- Linked CSS parsing, `@font-face` references and original font files; computed color and typography samples.
- Inline/external SVG rebuilt into a passive allowlisted subset. Original SVG is not exported; source and sanitized hashes distinguish the transformation.
- Visible headings/copy, links, favicon references, title/description, Open Graph and inert JSON-LD.
- SHA-256 deduplication, versioned manifest and JSON schemas, provenance, partial-failure reports, export directory and verified ZIP.
- Self-authored static, React SPA, CSS-heavy and blocked-resource fixtures with measured acceptance checks.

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

An export includes `manifest.json`, `report.json`, `report.md`, `README.md`, `LEGAL-NOTICE.md`, `schemas.json`, `copy/text-flat.txt`, assets under `media/`, and a sibling `.zip`. Findings remain in the manifest; color/typography observations are not yet a standalone design-token system.

Exit codes: **0** successful operation within declared scope, **1** runtime/output failure, **2** invalid arguments, **3** policy denial, **4** partial capture. `--fixture-name blocked` intentionally demonstrates exit 4. Success never means exhaustive website coverage. Failed outputs may remain for inspection.

## Local npm alpha verification

The **root package** is the CLI distribution; workspace packages stay private. The candidate version is `0.2.0-alpha.0`. No npm release or package-name availability is claimed.

```powershell
pnpm build
npm pack --dry-run
pnpm test:package
```

`test:package` checks the exact package allowlist, creates a local tarball, installs it into a separate consumer under ignored `artifacts/`, invokes its actual `site-extract` executable, checks exit codes, and captures all three owned fixtures. It does not publish. Browser installation is explicit; there is no browser-downloading postinstall hook.

The package contains compiled runtime modules, bundled fixture assets, package metadata, README, MIT license and third-party notices. Tests, TypeScript sources, source maps, build tooling, exports and development artifacts are excluded. Generated `dist/` files are included only in npm, never Git.

## Limits and safety

- Public and arbitrary private URLs fail closed before capture. There is no general `--allow-private`, authentication mode, crawl, CAPTCHA bypass or arbitrary clicking.
- One page; up to 1,800 px scrolling; 2,000 elements per bounded inspection pass; 100 requests; four concurrent HTTP fetches; 1 MB per response; 10 MB aggregate responses; 20 MB uncompressed export. Capture deadline is 15 seconds, browser launch has a separate 15-second timeout, and HTTP operations have five-second deadlines.
- ZIP assembly and captured bodies use bounded memory; this is not a streaming large-site exporter.
- PNG is the only raster export format currently supported. Complex SVG sprites/`use`, style-dependent SVG reconstruction, data/blob responsive sources, nested CSS import analysis, hidden copy, Shadow DOM and mobile/dark variants remain unsupported. SVG removal produces explicit partial diagnostics.
- Supplemental asset redirects are skipped with diagnostics; public-network DNS rebinding protection has not been implemented or certified. Browser background traffic is not claimed to be isolated by routing.
- CSS/font observations do not imply usage by every element, brand roles, asset licenses or permission to redistribute. Third-party resources retain their own rights.
- GitHub CI is configured for Windows/Linux and Node 22.14/24. Local verification is on Windows; hosted CI results must be checked after pushing.

## Roadmap and contributing

- **M0/M1:** workspace, schemas, fail-closed policy, real browser capture and ZIP — delivered.
- **M2:** responsive/CSS/font/SVG/metadata observations and owned fixture recall checks — delivered within the limits above.
- **M3:** SVG sprite reconstruction, Shadow DOM, viewport variants and evidence-backed asset semantics.
- **M4:** inert viewer and bounded, robots-aware crawling only after network enforcement is ready.
- **Release gates:** tested network isolation before public extraction; broader hostile tests, cross-platform CI, supply-chain review and explicit approval before npm publication.

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md), [PROGRESS.md](PROGRESS.md), [schema changes](docs/SCHEMA.md), and [the detailed roadmap](docs/ROADMAP_AND_TESTS.md).

## License

MIT — Copyright (c) 2026 Muhammed Sevim. See [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). The tool's license does not grant rights to third-party assets it may observe.
