# Website Intelligence Extractor

Local-first browser-observed asset inventory, built in milestones. Public URL capture is currently disabled: this implementation does not claim network-level SSRF protection.

## Development

Requires Node >=22.14 and pnpm 12.14.0.

```powershell
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
node dist/apps/cli/src/index.js --help
node dist/apps/cli/src/index.js --version
pnpm fixture
```

`pnpm fixture` serves self-authored samples on a printed ephemeral loopback port; Ctrl+C stops it. Internal packages are private. No global installation or publishing is required.

## Run a real browser capture

```powershell
pnpm exec playwright install chromium
pnpm build
node dist/apps/cli/src/index.js --fixture --out exports/my-capture
```

The command starts and closes its own local fixture server and disposable sandboxed Chromium. Choose a new output directory for each run; existing directories/ZIPs are never overwritten. Without `--out`, a timestamped directory is used. `pnpm dev --fixture` runs the source CLI.

Outputs include `manifest.json`, `report.json`, `report.md`, `README.md`, `LEGAL-NOTICE.md`, generated JSON schemas, visible copy, original PNG files, and a sibling ZIP. The manifest and report are Zod-validated; all ZIP members and resource hashes are verified before success. Identical image bytes occupy one file, while separate URL observations remain in the manifest.

CLI exit codes: 0 successful operation within the documented scope, 1 runtime failure, 2 invalid arguments/configuration, 3 policy denial, 4 partial extraction. Success does not mean exhaustive website coverage. Browser launch/capture errors produce failed reports when output remains writable; output/ZIP failures return 1 and may leave incomplete output for inspection.

## Current coverage and limits

- M1: observed requests/status/byte counts; PNG images and simple CSS backgrounds; visible heading/paragraph/navigation/button/footer copy; title and description; source usages; exact SHA-256 dedupe.
- Only PNG binaries are exported. HTML, JavaScript and SVG are never emitted as active documents. SVG sanitization/export, modern font extraction, responsive variants and richer copy hierarchy remain M2+.
- One page, no scrolling or clicking, 2,000 inspected elements, 100 requests, four concurrent fetches, 1 MB per response, 10 MB response total, 20 MB uncompressed export. Capture has a 15-second deadline; browser launch has its own 15-second timeout and outstanding HTTP operations have five-second deadlines.
- This small slice uses bounded in-memory response buffers and ZIP assembly; it is not a streaming large-site exporter.
- The SVG font fixture is self-authored but is not a Chromium-loadable modern font test.
- Playwright routing restricts fixture requests, frames, WebSockets and methods; it is not an OS-level browser egress sandbox. Only bundled owned content is supported. No claim of isolation for arbitrary hostile pages, DNS rebinding, or browser background traffic.
- Tests currently run on Windows; other platforms and broader hostile browser cases remain release gates.

## Safety and scope

URL validation and IP classification are not an egress sandbox. Public URLs fail closed before DNS lookup or browser startup. Local fixture mode is reserved for a server started by the tool, never an arbitrary private URL. Exports are inventories, not runnable website mirrors. Third-party assets retain their independent rights.

Specifications: `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY_AND_LEGAL.md`, `docs/ROADMAP_AND_TESTS.md`. Implementation status and command results: `PROGRESS.md`. Decisions: `docs/DECISIONS.md`.
