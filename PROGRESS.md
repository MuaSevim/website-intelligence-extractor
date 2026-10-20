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
