# Engineering decisions

- M0: strict TypeScript ESM workspace, shared root compilation and private internal packages. No publication configured.
- Public extraction fails closed regardless of resolver result: IP classification is defense-in-depth, not DNS-rebinding protection.
- Fixture capture will start an owned server itself; no general private-address override or user-provided fixture URL.
- Versioned strict Zod contracts produce JSON Schema. Initial finding variants reflect implemented scope only.
- Self-authored SVG font fixture exercises font references; it is not a modern Chromium font-loading acceptance test. That remains M2.
- M1: Chromium's process sandbox is explicitly enabled. The CLI starts a fixed owned fixture server and passes its exact origin to a Node HTTP transport. Every routed request is checked, only GET/HEAD are allowed, redirects are not followed by that transport, and response streams are limited before buffering. No cookies or target request headers are forwarded/stored. Public capture remains disabled because routing cannot enforce all browser egress.
- PNG-only binary export avoids emitting active SVG/HTML before a vetted sanitization pipeline exists. All observed response metadata is retained in the report; unavailable image findings cause partial status.
- Root TypeScript compilation uses relative source imports across small workspace modules. Packages are private, not standalone published artifacts.
- For the bounded local slice, fflate assembles and round-trip verifies ZIPs in memory (20 MB uncompressed ceiling), and network bodies buffer at most 1 MB each at concurrency four. Streaming archive/staging storage is deferred and required before raising limits.
- Output directories and ZIPs use exclusive creation. ZIP members come only from validated, generated paths, never target URL paths. Exported copy is plain text, not target HTML.
- Success is relative to declared M1 scope, not complete coverage; unsupported modules are listed in every report. No inference scores or coverage percentages are fabricated.

## Public development / alpha packaging

- The existing root package is the npm distribution (`website-intelligence-extractor`, candidate `0.2.0-alpha.0`); workspace packages remain private. No workspace protocol dependencies appear in the published root metadata. Package name availability and publication are not assumed.
- Keep the existing MIT license/copyright and use the actual Git remote in package metadata. Include the MIT notice for React/React DOM/Scheduler bundled only into the owned SPA fixture.
- A narrow npm `files` allowlist includes executable runtime JS, required fixture bundle/font, README and licenses. Production compilation excludes tests/declarations/maps; old development outputs are excluded by the allowlist. Build outputs remain Git-ignored.
- `prepack` builds the candidate; install has no browser-download lifecycle hook. `test:package` uses a real tarball and isolated local npm consumer, testing the generated executable shim on Windows and Unix. Cross-spawn is a development-only dependency for portable process invocation.
- CI uses read-only repository permission and Windows/Linux × Node 22.14/24, installs Chromium explicitly, and runs typecheck/lint/build/tests plus the installed-package smoke check. No publish workflow or credentials are configured.

## M2

- Add css-tree for bounded stylesheet AST inspection and xmldom for non-executing SVG XML parsing. SVGs are rebuilt into a restrictive tag/attribute subset, never exported as original active documents. DTD/entity input and malformed XML are rejected, traversal is bounded, and removals are reported. Complex SVG reconstruction remains M3.
- Add a shared request/resource registry with exact-origin policy, cached bounded observations and synchronized content-addressed writes. Supplemental resources use the same transport/budgets as browser observations; redirects are explicitly skipped in supplemental fetching.
- A 250 ms DOM-quiet window (1.5-second ceiling), capped scrolling and bounded font readiness improve fixture hydration/lazy capture without indefinite network-idle waits. Capture cancellation also aborts outstanding Node HTTP requests.
- Build a self-authored geometric OpenType font and React SPA bundle locally using development-only tooling. The distributed fixture code needs no React/opentype/esbuild runtime installation.
- Schema 1.1.0 adds typed observation variants and explicit original/sanitized resource representation; old strict consumers must upgrade. See `docs/SCHEMA.md`.
- Recall denominators are declared fixture assets and eligible semantic copy blocks. Decorative font glyph samples are not copy targets. Tests independently compare URL/text expectations to actual browser output; no open-web completeness is inferred.

## Isolation, M3, M4 and release track

- Public capture runs Chromium in a Docker container with `--network none`, read-only root, dropped capabilities, non-root user and a seccomp profile (default-deny plus `chroot` for Chromium's namespace sandbox). All traffic goes through a host-side broker that resolves, classifies and pins destination IPs per request, so DNS rebinding cannot swap the address after validation. Where Docker is unavailable the CLI fails closed rather than falling back to routing-only checks. See `docs/NETWORK_ISOLATION.md`.
- Worker/host IPC uses bounded, schema-validated messages; the worker is not trusted.
- Crawling is intentionally capped (5 pages, same origin, robots.txt, serialized rate limit) to keep the tool an inventory aid, not a mass crawler.
- The viewer is generated from JSON with a hash-based CSP and text-only DOM rendering; no target HTML is ever embedded.
- Logo/consent classifications are labelled heuristic with recorded evidence rather than asserted facts.
- No stable plugin API: loading third-party code would undermine the safety model (see `docs/PLUGIN_CONTRACTS.md`).
- Release workflow is manual-dispatch only, uses npm trusted publishing (OIDC, provenance) and a protected `npm-publish` environment; it never runs without a maintainer approving it.
