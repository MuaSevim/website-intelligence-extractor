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
