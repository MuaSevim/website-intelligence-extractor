# Project Instructions — Website Intelligence Extractor

## Mission
Build a production-minded open-source TypeScript CLI that captures accessible website assets and content through real browser observation and exports an explainable, useful, organized ZIP. Start with a tested single-page MVP. Treat this folder's `docs/` files as the authoritative specification; when requirements conflict, prefer the safety document, followed by architecture, then product specification. If a requirement cannot yet be implemented, document the gap honestly.

## Agent working style
- Act as a senior TypeScript/browser-engineering team. Execute work, not just discuss approaches.
- Read `README.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY_AND_LEGAL.md`, and `docs/ROADMAP_AND_TESTS.md` before coding.
- Implement in milestone order. Do not build the whole v1 upfront or silently skip safety controls.
- Keep a `PROGRESS.md` with completed tasks, commands run, test results, known gaps, and next steps; update it at the end of each milestone.
- Make reasonable design decisions independently and record significant ones in `docs/DECISIONS.md`.
- Before editing large areas, outline the immediate milestone and files to change; then implement, test, and summarize.
- Avoid placeholder success output, fake extraction counts, dummy test assertions, or hardcoded 'example.com' extraction results.
- Keep source modules small, clearly named and testable. Do not place all browser logic in a single file.
- Test only owned/local fixtures during automated integration runs. Public-site checks must be user-triggered, low-rate, and respect target policies.
- Never perform GitHub publication, npm publication, account authentication, installing global tooling, or external side-effect actions without explicit user approval. Installing project dependencies and Playwright's browser binaries may be proposed; ask first if environment permissions require it.

## Technology defaults
- TypeScript with `strict` enabled, Node.js >=22.14, pnpm workspaces.
- Playwright for browser capture; Vitest for unit tests; Zod for runtime schemas.
- Optional dependencies only when clearly justified. Prefer streaming file writes and deterministic output.
- `apps/cli`, `packages/core`, `packages/browser`, `packages/extractors`, `packages/exporter`; create additional packages only when useful.
- Use repository-local workspace dependencies. Avoid unnecessary global installs and network SDK services.

## Minimum viable behavior
- CLI accepts a public http(s) URL, verifies it and begins a bounded browser capture.
- Capture network resources, page DOM, visible text hierarchy, images including srcset, simple SVG, styles/CSS backgrounds, font references/files when downloadable, colors, favicons and page metadata.
- Store binaries with safe filenames and SHA-256 dedupe; preserve byte originals by default.
- Record where each finding came from and distinguish observed facts from inferred roles.
- Produce export directory + ZIP + manifest + README + diagnostics/report; verify references before claiming success.
- Handle partial failures cleanly, report skipped items, never fabricate 'complete coverage'.

## Security invariants — never skip
- Public mode blocks loopback, private, link-local, cloud metadata, `file:`, and other non-http(s) destinations by default, including redirects and subresources. No DNS-only naive allowlist: design for resolved-IP and network-egress enforcement; document environments where this cannot be guaranteed.
- Default browser has no personal profile, cookies, credentials, file permissions or downloads; do not bypass CAPTCHA, login gates or anti-bot challenges.
- Do not intentionally submit forms or click state-changing controls. URL fetching and GET requests can still cause side effects, so remain conservative.
- Bound pages, time, response bytes, output bytes, recursion, scroll and DOM traversal.
- Sanitize SVGs and HTML previews; escape content in viewer; don't run target-site scripts from exports.
- Validate and normalize output paths; redact secrets in stored URLs; no cookies/authorization headers in exports.
- Respect robots.txt in crawl mode, use rate limits/backoff, and stop on protections.
- No telemetry, no publication, and no execution of arbitrary downloaded files.

## Quality gate after every milestone
- Run package-manager install only when dependencies changed.
- Run `pnpm typecheck`, `pnpm lint` (once configured), `pnpm test`, and `pnpm build` (once configured).
- For browser-specific milestones, run fixture integration tests and an actual CLI smoke test against localhost fixture.
- Validate exported JSON against schemas and ZIP members against manifest references.
- Do not call a phase complete while required checks fail; write known failures in `PROGRESS.md`.

## Product boundaries
- Build an **asset inventory**, not a runnable mirrored copy of someone else's site.
- No authenticated extraction, scraping protection evasion, arbitrary deep clicking, mass crawling, or cloud service in the MVP.
- Do not assume exported third-party assets are licensed for reuse. Preserve attribution/provenance and ship a notice.
- Framework detection is auxiliary; extraction primarily observes Chromium output.
- Keep the emitted export schema versioned and document breaking changes.
