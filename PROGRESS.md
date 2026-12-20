# Progress

## M0 — complete (2026-10-20)
- Workspace, CLI shell, strict contracts/JSON Schema generation, policy and self-authored static fixture implemented.
- `pnpm install`: initially failed because pnpm blocked esbuild's build script; explicitly allowed only esbuild, then installation passed.
- `pnpm typecheck`, `pnpm lint`, `pnpm build`: passed.
- `pnpm test`: 25/25 passed, including fixture HTTP/byte checks and hostile URL/path tests.
- Built CLI `--help` and `--version`: passed; public URL invocation refused before network access.
- Public extraction disabled pending enforceable network egress isolation.
- Next: M1 browser capture, safe asset store and ZIP, integration and CLI smoke checks.

## M1 — complete, owned-fixture vertical slice (2026-10-20)

### Delivered
- Disposable Playwright Chromium with process sandbox explicitly enabled; no personal profile, permissions, service workers, downloads, popups, additional frames or WebSocket capture.
- Exact-origin fixture transport: GET/HEAD only, redirect destinations rechecked, four-request concurrency ceiling, streaming byte enforcement before bounded buffering, request and absolute response deadlines.
- Network observations, visible semantic copy/headings, DOM images, simple computed backgrounds, title/description, provenance, and image decode diagnostics.
- Signature-identified PNG originals, SHA-256 deduplication, exclusive output creation, versioned manifest/report/schema JSON, notices, plain-text copy and round-trip-verified ZIP.
- Public URLs still exit 3 before any capture. `--fixture` starts only the bundled owned server.

### Commands and actual results
- `pnpm install`: passed after adding Playwright/fflate; lockfile updated.
- `pnpm exec playwright install chromium`: passed (available Chromium reused; Windows helper downloaded).
- First M1 `pnpm test`: 28 passed / 1 failed, plus an unhandled stream error. Oversize response rejection raced the stream end event. Fixed with immediate promise rejection and explicit stream destruction; added an absolute response deadline.
- Export inspection found the initial encoded PNG sample could not be decoded. Replaced it with a self-authored RGBA PNG encoder with valid CRCs, and added browser decode diagnostics.
- Final `pnpm typecheck`: passed.
- Final `pnpm lint`: passed.
- Final `pnpm test`: **3 files, 29 tests passed**, no unhandled errors; 14.17 seconds. Includes actual Chromium capture, exact bytes/dedupe, schema/reference integrity, corrupted-asset rejection, byte-limit failure, redirect/method policy, cancellation cleanup and CLI exit codes.
- Final `pnpm build`: passed.
- `node dist/apps/cli/src/index.js --fixture --out artifacts/m1-final`: exit 0, status success, 2 resource URL records, 9 findings.
- Reopened saved `artifacts/m1-final.zip` with fflate, validated manifest/report with Zod, checked all member references and asset SHA-256 hashes: passed. 4,574 bytes, 8 members, 4 observed requests, 1 unique PNG. Exported PNG separately opened successfully.

### Limitations and next milestone
- M1 success is scoped to the owned fixture and implemented PNG/copy/metadata slice, not exhaustive extraction or production public-network readiness.
- Browser routing is not OS egress enforcement. Arbitrary public/private target capture remains unavailable. DNS-rebinding and hostile-browser isolation have not been claimed or certified.
- SVG/HTML/JS binaries are not exported; sanitization, modern fonts, responsive images, richer copy hierarchy, lazy loading and broader MIME support remain M2+.
- Buffers are capped, but ZIP assembly is in memory rather than streaming. Output JSON writes and archive failures may leave incomplete directories; existing output is never overwritten.
- Windows-only verification so far; no cross-platform CI runs or publication. pnpm reported ESLint 9 deprecated; lint currently passes, upgrade remains maintenance work.
- Earlier smoke directories remain as development artifacts. **Use `artifacts/m1-final.zip` as the verified deliverable.**
- Next: M2 core coverage and self-authored SPA/CSS-heavy fixtures, including safe SVG handling and modern font tests. Stopped after M1 as requested.

## Public development and npm alpha preparation — verified (2026-10-20)

### Inspection and changes
- Started from a clean Git working tree at `f749135`, with origin `https://github.com/MuaSevim/website-intelligence-extractor.git`. Preserved the existing M0/M1 implementation and MIT license (Muhammed Sevim, 2026).
- Prepared the root npm package as `website-intelligence-extractor@0.2.0-alpha.0`: executable `site-extract` bin/shebang, Node >=22.14, MIT metadata, actual repository/homepage/issues URLs, narrow distributable allowlist. Internal packages remain private.
- Added production compilation, LF executable output, explicit prepack build, and a real tarball/install/executable verification script. No install hook downloads a browser.
- Added read-only GitHub Actions CI: Windows/Linux × Node 22.14/24, frozen dependencies, explicit Chromium installation, typecheck/lint/build/tests and package verification. Hosted jobs have not been run from this session; no push was performed.
- Updated Windows setup/current features/limits/roadmap; added contributor/security guidance, schema notes, and bundled React license notice. Generated outputs, archives, dependencies and secret environment files remain excluded from Git; npm uses a positive file allowlist.

### Packaging checks actually run
- Pre-M2 preparation gate: typecheck/lint/build and all 29 existing tests passed. Initial local package installation and fixture smoke test passed.
- Added runtime `css-tree` and `@xmldom/xmldom`; development React/esbuild/opentype tooling, type definitions and cross-spawn via `pnpm add`; lockfile updated. No global installation or publication.
- Final `npm.cmd pack --dry-run` (PowerShell equivalent of `npm pack --dry-run`): passed, including prepack build. **19 files; 89.6 kB tarball / 281.8 kB unpacked**. Only runtime JS, required owned fixture bundle/OpenType asset, package metadata, README, LICENSE and THIRD-PARTY-NOTICES included. No source tests/maps, build scripts, development server executable, exports or artifacts.
- Final `pnpm test:package`: passed. Created and installed a real local tarball in `artifacts/package-check-vOzQTs/consumer`; invoked installed executable help/version, public URL exit 3, static/SPA/CSS-heavy captures (exit 0), and blocked fixture (exit 4). Reopened exported ZIPs and validated manifest schemas/member references. Static installed-package ZIP: `artifacts/package-check-vOzQTs/consumer/capture.zip`.
- `git ls-files dist artifacts exports node_modules`: empty. `git check-ignore` confirmed generated JS, capture ZIPs, exports, tarballs and `.env.local` are ignored. `git diff --check`: passed.
- No npm publication, GitHub push, account authentication or third-party target extraction performed. Package-name availability is not claimed.

## M2 — verified owned-fixture coverage (2026-10-20)

### Delivered
- Shared bounded registry for browser/supplemental responses, stylesheet text, original PNG/font assets and synchronized hash-deduplicated storage.
- HTTP(S) responsive candidates and picture sources, capped lazy scrolling, computed background/mask/pseudo images; stylesheet-relative URLs and font-face declarations via bounded CSS AST traversal.
- Inline/external SVG passive-subset sanitization with source/derived hashes; favicon, links, Open Graph and inert JSON-LD; observed computed colors and typography without fabricated role inference.
- Bounded hydration quiet window, font-load diagnostics, cancellation of outstanding HTTP requests, partial diagnostics for unsupported/blocked assets.
- Actual React SPA plus CSS-heavy fixtures; self-authored build-generated OpenType font (loaded successfully in Chromium). Declared expected URL/copy inventories and measured acceptance assertions.
- Versioned export schema 1.1.0 and documented strict-consumer upgrade requirements.

### Commands and results
- `pnpm typecheck`: passed.
- `pnpm lint`: passed.
- `pnpm build`: passed (also rerun by final npm dry-run after setting LF production output).
- Final `pnpm test`: **4 test files, 35 tests passed**, no unhandled errors; 24.59 seconds. Includes M0/M1 regressions, Chromium M2 fixtures, sanitized hostile SVG/DTD/malformed input, CSS reference resolution, blocked requests, byte limits, cancellation, archive hash integrity and exact CLI exit codes.
- Measured declared fixture recall: static **3/3 assets, 5/5 copy blocks**; React SPA **1/1, 2/2**; CSS-heavy **7/7, 3/3**. All meet the fixture-specific >=95% asset / >=98% copy targets. This does not measure arbitrary websites or all rendered text.
- `node dist/apps/cli/src/index.js --fixture --fixture-name spa --out artifacts/m2-spa-smoke`: passed, 1 resource and 8 findings.
- Final `node dist/apps/cli/src/index.js --fixture --fixture-name css-heavy --out artifacts/m2-alpha-css`: passed, **8 resources and 26 findings**; ZIP at `artifacts/m2-alpha-css.zip`. Installed-package execution independently verified the same features.
- Blocked fixture tests return partial status, preserve diagnostics and record no successful forbidden-destination response. Public mode remains disabled before browser startup.

### Remaining limitations / next steps
- Required network-level isolation for arbitrary public extraction is still unimplemented and untested; no claim of public-network readiness. Routing does not cover browser background egress.
- PNG-only raster export; complex SVG/use reconstruction, data/blob srcset, nested CSS imports, hidden copy, shadow roots and viewport/dark variants remain deferred. Supplemental redirects are skipped with explicit diagnostics.
- Passive SVG sanitization may remove styling/features and reports removals; it is not full-fidelity reconstruction. ZIP/body buffering remains bounded in-memory.
- Local checks were on Windows. Review actual hosted CI results after pushing before claiming Linux/Node-matrix verification. Existing ESLint 9 deprecation remains maintenance work.
- Next feature milestone: M3 asset semantics. Before an npm release, review hosted CI and remaining release/supply-chain gates and obtain explicit publish approval. A local Git commit records this verified work; nothing is pushed or published by this task.

## Isolation and M3 continuation — in progress (2026-11-03)

- Uncommitted work survived the interrupted sessions: network-none Docker worker, bounded schema-validated IPC, pinned-IP HTTP(S) broker, seccomp profile, image build and isolation verification scripts.
- Added and fixture-tested local/external SVG symbol reconstruction and cycle rejection, nested open Shadow DOM, hidden/region/consent-candidate copy annotations, mobile/dark observations, evidence-backed logo candidates and responsive grouping.
- Added canonical content-deduplicated descriptive filenames and signature recognition for JPEG/GIF/WebP/AVIF in addition to PNG. Broader format acceptance tests remain to be completed.
- Current checks: `pnpm typecheck` passed; `pnpm lint` passed; `pnpm test` passed **42 tests across six files** (17.41 seconds). These are local unit/fixture tests, not yet proof of container isolation.
- Docker Desktop is now installed and its Linux engine has been started by the user. `pnpm isolation:build` is running; actual container capture/security tests are next. Public CLI capture remains blocked until those tests pass and integration is completed.
- Viewer, crawling and remaining release checks are still unfinished. No production-ready or public-extraction claim is made.

### Docker verification and public CLI integration (2026-11-03)
- `pnpm isolation:build`: first attempt exceeded the shell's two-minute timeout; rerun without a shell timeout completed and installed Chromium in the local isolation image.
- First `pnpm test:isolation` failed: default-deny seccomp blocked `chroot`, used by Chromium inside its unprivileged sandbox namespace. Added only that syscall; capabilities remain dropped, root filesystem read-only, network none, non-root user and Chromium sandbox enabled.
- `pnpm build` and subsequent `pnpm test:isolation`: passed. Owned CSS-heavy capture, forbidden-loopback partial capture, no-route namespace probe and exported ZIP verification succeeded in `artifacts/isolation-check-ZyltCq`.
- Connected the URL CLI to the isolated runner and pinned-IP public broker, with DNS/address preflight, cancellation, failed reports and fail-closed missing-runtime behavior. No third-party site has been captured.
- Added direct IPv4/IPv6 TCP, UDP, effective-capability, seccomp, uid and read-only filesystem probes plus a real production-broker private-target denial test to the isolation script. Expanded gate execution is pending the refreshed image build.
- Docker build now pins the base image digest and uses exact locally installed runtime dependency versions in a separate layer, so application changes can reuse Chromium/dependency layers. The refreshed build is running.
- Added a generated searchable offline viewer with hash-based CSP, inert JSON, text-only DOM rendering and no external requests. Actual browser injection/search test passed.
- Latest local gate: `pnpm typecheck`, `pnpm lint` passed; `pnpm test`: **43 tests across seven files passed** (25.76 seconds). Later public-policy cleanup still needs its final gate.
- Screenshots, crawl and final release work remain unfinished. The image build and expanded gate are the immediate next steps.

## M5 release preparation — local gate verified (2026-12-20)

### Delivered
- Docs: CODE_OF_CONDUCT.md, CHANGELOG.md, docs/PLUGIN_CONTRACTS.md (explicitly no stable plugin API), schema compatibility policy, decision records for isolation/M3/M4/release.
- `.github/workflows/release.yml`: manual-dispatch only, npm trusted publishing (OIDC + provenance) behind a protected `npm-publish` environment. Never run.
- `samples/css-heavy-fixture/`: export from the owned fixture (checked: no local paths/personal data).
- Dev-dependency security: vitest 3 → 4.1.12, eslint/typescript-eslint/cross-spawn updated, pnpm overrides for `vite` and `semver`. `pnpm audit` (all deps) and `pnpm audit --prod`: no known vulnerabilities.
- `scripts/verify-package.mjs` pins the consumer's Playwright to the checkout's version (a floating range had resolved to a release whose browser binaries were not installed, failing the installed-package capture).

### Commands and results (Windows, Node 24)
- `pnpm typecheck`, `pnpm lint`, `pnpm build`: passed.
- `pnpm test`: 8 files, 45 tests passed.
- `pnpm test:package`: passed (27 packaged files, installed bin, fixture ZIP verified).
- `pnpm isolation:build` + `pnpm test:isolation`: passed (network-none container, TCP/UDP/caps/seccomp/read-only probes, owned capture, private-destination denial, ZIP verification).
- `node dist/apps/cli/src/index.js --doctor`, fixture CLI captures (SPA, CSS-heavy): passed.

### Known gaps before a public release
- GitHub-hosted CI (Linux/macOS/Windows × Node 22.14/24, plus the Docker isolation job) has not run; nothing is pushed.
- No third-party site has been captured; compatibility with real sites is unclaimed. Isolation needs Docker Linux containers.
- Nested sitemap indexes, data/blob srcset, closed shadow roots, streaming ZIP assembly deferred.
- npm package name availability unverified; nothing published. Publication requires explicit maintainer approval, an npm account with 2FA, a configured trusted publisher and the `npm-publish` environment.

## Control center, site profile and real-site bug sweep — verified (2026-12-20)

### Delivered
- **Control-center viewer** (`index.html`): Overview, Brand, Content, Media, Navigation, Coverage, Explorer; light/dark, responsive, offline, hash-based CSP, `textContent`-only rendering, validated `href`/`src`/color values (a hostile `javascript:` link, `</script>` injection and CSS-injection color are tested inert).
- **`site-profile.json`** (SiteProfile 1.0.0, in `schemas.json`) and **`brief.md`**.
- Inline `data:` images stored (compact manifest descriptor); empty `data:,` dropped.
- Failure diagnostics name the request and the reason (fixed host-side vocabulary).
- Status: disclosed SVG sanitization no longer forces `partial` (`deriveStatus`).
- Version 0.4.0-alpha.0; docs/USAGE, README (with screenshots from an owned fixture), SCHEMA, CHANGELOG updated.

### Bugs found by real-site runs and fixed
1. **Concurrency rejection (SpaceX run):** the public broker rejected requests beyond 4 in flight instead of queuing, so scripts/CSS/fonts were dropped and no copy rendered. Now queued; regression test added. Shipped as 0.3.1-alpha.0.
2. **Opaque diagnostics:** blocked requests said only "blocked under network policy".
3. **False `partial`** from a `data:,` favicon and from benign SVG sanitization; huge inline base64 URLs would have bloated manifests.

### Checks (Windows, Node 24)
- `pnpm typecheck`, `pnpm lint`, `pnpm build`: passed. `pnpm test`: 9 files, 50 tests passed. `pnpm test:package`: passed. `pnpm isolation:build` + `pnpm test:isolation`: passed.
- Live: SpaceX home page (before/after fix), `http://example.com` (JS-rendered; now `success`). Viewer screenshots reviewed in light, dark and 390px widths; all images load under the CSP with no network requests or console errors.

### Known gaps
- Videos, large images (>1 MB) and animation are not captured; the viewer does not render captured fonts (CSP `font-src 'none'`).
- Inline `data:` handling covers `<img>`, CSS background and icon references, not `data:` srcset.
- Real-site compatibility is based on two live pages; treat as alpha.

## 0.5.0-alpha.0 — design board, design tokens, real-site bug sweep (2026-12-20)
- **Design capture:** style samples are aggregated with occurrences, on-screen area, element tag, effective backdrop, letter-spacing, text-transform, radius, shadow; site CSS custom properties and breakpoints are parsed from stylesheets; inline-SVG logo evidence. Manifest schema 1.3.0, profile 1.1.0 (`design` section). New exports `design-tokens.json` (W3C format) and `tokens.css`.
- **Viewer rebuilt around a Design board** (palette by real use, contrast on real backdrops, type in the site's own fonts under `font-src 'self'`, radii/shadows, tokens, logo/imagery, copy buttons for CSS/Tailwind/JSON). Tabs: Design, Content, Media, Structure, Coverage, Raw data. Light/dark/mobile checked with screenshots; hostile radius/shadow/letter-spacing/CSS-variable values proven inert by test.
- New owned `brand` fixture; docs screenshots regenerated from it (`docs/images/control-center-*.png`). SpaceX figures are generated locally only (`scripts/capture-figures.mjs`) and are not committed.
- Live captures (user-approved, one page each, robots.txt read first): spacex.com (desktop, mobile, dark, final design capture), rocketlabcorp.com, nasa.gov. blueorigin.com NOT captured: its robots.txt request was answered with a bot-verification checkpoint, treated as a protection signal.
- Bugs found and fixed: `load` timeout discarding whole captures (nasa.gov), rejected files charged to the aggregate budget (starved fonts), mislabelled size-limit message, backdrop-less contrast, default-link-blue as accent, white as "muted", invisible logo on light checker, nav count class collision.
- Docs: `docs/THESIS.md` (spacex.com), USAGE, SCHEMA, README, CHANGELOG updated.
- Known gaps: contrast over photos/video not measured; inline `<style>` tokens not read; no video/animation capture; one page per run by default; fixed 1 MB/10 MB budgets.
