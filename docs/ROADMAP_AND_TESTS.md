# Execution Roadmap, Agent Tasks and Acceptance Tests

## Definition of done for every milestone
- Implementation is real, not a mock.
- Typecheck, unit tests, build and relevant fixture integration tests pass.
- Security regressions not introduced.
- CLI behavior documented and verified by actual run.
- `PROGRESS.md` updated: delivered features, commands/results, known limitations, next milestone.

## M0 — Bootstrapping and schemas
- [x] Initialize Node TypeScript pnpm workspace and CLI with `--help`, `--version`, error codes.
- [x] Set ESLint, Vitest, build/typecheck commands and CI-ready scripts.
- [x] Define and validate `ExecutionPlan`, `Resource`, `Finding`, `ExportManifest`, `Diagnostics` schemas.
- [x] Establish safe URL policy and tests; defend against redirects and subrequests by architecture.
- [x] Build a static fixture server with self-authored HTML/CSS/image/font/SVG samples.
- [x] Write local development instructions.

**Gate:** CLI works; schemas validate; static fixture loads; URL-policy attack tests pass. `--help` never starts Chromium.

## M1 — Browser runtime and first ZIP
- [x] Start disposable Chromium; close it after errors/interruption.
- [x] Capture requests/responses with body budgeting; store data safely.
- [x] Inspect DOM text/heading hierarchy, images, simple CSS backgrounds and metadata (initial visible-copy subset).
- [x] Download allowed fixture resources and write SHA-256-indexed files, manifest and ZIP. Public resources remain disabled until verified network-egress enforcement exists; initial binary export is PNG-only.
- [x] Write useful summary/report, including partial failures.
- [x] CLI integration test extracting local fixture **with explicit local-fixture/test policy** (do not loosen default public-mode security).

**Gate:** open generated ZIP; inspect image and copy files; manifest paths all resolve; no duplicate bytes for identical assets.

## M2 — Core coverage
- [x] Handle HTTP(S) `srcset`, `<picture>`, bounded lazy images, computed CSS backgrounds and pseudo-elements (data/blob candidates deferred).
- [x] Capture and parse linked CSS text; extract `@font-face` references and allowed fixture font files (nested CSS imports deferred).
- [x] Extract passive-subset inline/external SVG; collect icons/links/favicon/OG/JSON-LD data. Removed SVG features produce diagnostics; complex reconstruction remains M3.
- [x] Sample computed typography and colors; observations only, role inference deferred to M3.
- [x] Create React SPA fixture and CSS-heavy fixture with expected-resource/copy manifests.

**Gate:** fixture asset/text recall targets measured, no false 'complete' status when blocked.

Measured on the declared owned-fixture manifests: static 3/3 assets and 5/5 copy blocks; SPA 1/1 and 2/2; CSS-heavy 7/7 and 3/3. All exported references/hash checks pass; blocked fixture returns partial status. These are fixture-specific measurements, not open-web coverage claims.

## M3 — Asset semantics
- [ ] Standalone SVG `<symbol>/<use>` reconstruction with safe defs and cycle checks.
- [ ] Open Shadow DOM recursion, viewport variants and dark-mode option.
- [ ] Brand logo ranking with auditable evidence.
- [ ] Responsive image families and optional perceptual clustering.
- [ ] Better semantic copy grouping, consent/banner segregation and meaningful filenames.

**Gate:** hard fixtures (sprites, responsive, shadow DOM) pass expected assertions.

## M4 — Viewer and crawl
- [ ] Generate offline asset explorer with search, category filtering, palette/swatches and provenance.
- [ ] Add screenshots/reference output.
- [ ] Implement sitemap-assisted bounded crawl, robots and rate limits.
- [ ] Deduplicate shared global copy across pages and capture navigation graph.
- [ ] Validate site-level report and per-page summaries.

**Gate:** exported offline viewer displays sanitized artifacts and never executes injected payloads; crawler stays within scope and budgets.

## M5 — Release-ready v1.0
- [ ] Stable versioned schemas, compatibility docs and plugin contracts.
- [ ] Test on Windows/macOS/Linux; Node supported versions.
- [ ] Run dependency/supply-chain audit, add SECURITY.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md as appropriate.
- [ ] Add full chosen LICENSE, package metadata, sample exports only from owned fixtures.
- [ ] Publish pre-release to npm only after explicit user approval; verify npx and README commands.
- [ ] Set OIDC trusted publishing and protections; version/release notes.

**Gate:** clean-machine install+run, safe CI tests, validated package tarball; user approves publication.

## Required automated fixtures
1. `static`: paragraphs, nav, CTA, OG meta, favicon, inline SVG, image, exact CSS colors.
2. `spa`: JS loads content after navigation, dynamic image and headings; check hydration observation.
3. `css-heavy`: background image, pseudo-element icon, external stylesheet, font-face and CSS variables.
4. `responsive`: desktop/mobile picture, srcset, dark mode.
5. `svg-sprites`: internal/external `<use>`, defs, gradients, nested reference, malicious/cyclic case.
6. `lazy-loading`: images activated by scroll, finite limits.
7. `shadow-dom`: open nested custom components, closed root diagnostic.
8. `hostile`: private redirect, DNS rebinding simulation, huge responses, zip-slip filenames, SVG script, infinite-scroll.

## Metrics
- Resource recall = correct expected downloadable fixtures found / eligible fixture resources.
- Copy recall = correct expected copy blocks found / eligible fixture copy blocks.
- Referential integrity = 100% local manifest references exist in ZIP.
- Safety = 0 disallowed network destinations reached in hostile fixture tests.
- Robustness = all failures terminate with defined exit codes and diagnostics.

**Targets (on controlled fixtures only):** >=95% eligible resource recall, >=98% eligible copy recall, 100% reference integrity, 0 forbidden network reaches. These are future goals, not measured performance.

## Suggested CLI exit codes
0 success, 1 runtime failure, 2 invalid input/config, 3 policy blocked, 4 partial extraction (only where explicitly documented). Define exactly in README and test; never report `0` for silently missing requested outputs.

## Project documentation as implementation progresses
- `PROGRESS.md`: status with timestamps, tests run, failures, next steps.
- `docs/DECISIONS.md`: architecture decision records with tradeoffs.
- `CHANGELOG.md`: after release candidate.
- `docs/SCHEMA.md`: data-format versioning, once implementation settles.
