# Contributing

Thanks for helping! This project is a **safety-first inventory tool**, so contributions are welcome as long as they keep that promise.

## Quick start

```powershell
git clone https://github.com/MuaSevim/website-intelligence-extractor.git
cd website-intelligence-extractor
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm build
pnpm typecheck && pnpm lint && pnpm test
```

Needs Node ≥ 22.14. For isolation work also Docker Desktop (Linux containers): `pnpm isolation:build && pnpm test:isolation`. Before a PR also run `pnpm test:package`.

## Layout

| Path | Purpose |
|---|---|
| `apps/cli` | CLI entry, argument handling, exit codes |
| `packages/core` | URL policy, schemas (Zod), crawl logic |
| `packages/browser` | Playwright capture, request registry, Docker isolation + broker |
| `packages/extractors` | DOM / CSS / SVG inspection |
| `packages/exporter` | Export directory, ZIP, offline viewer |
| `fixtures/` | Owned test sites (static, SPA, CSS-heavy, …) |
| `tests/` | Vitest unit + browser integration tests |

## Ground rules

1. **Never weaken a safety control** (`docs/SECURITY_AND_LEGAL.md`): fail-closed public mode, no private destinations, no credentials, bounded everything, inert output.
2. **Test only owned fixtures.** No automated tests against third-party sites. Add a fixture instead.
3. **Be honest in output.** No fake counts, no "complete" claims, no placeholder results. Unsupported things go in diagnostics.
4. **New findings need** provenance, a strict schema, budgets and a real fixture assertion.
5. **Schema changes**: bump the version, document it in `docs/SCHEMA.md` and `CHANGELOG.md`.
6. Keep modules small and named for what they do.

## Pull requests

- Branch from `main`, keep PRs focused, describe what you ran (typecheck, lint, tests, isolation if relevant).
- Add a decision note to `docs/DECISIONS.md` for significant design choices.
- CI runs Linux/macOS/Windows × Node 22.14/24 and a Docker isolation job — it must be green.
- Don't commit exports, archives, `dist/`, or captured third-party assets.

## Ideas that would help

Nested sitemap indexes · data/blob `srcset` · streaming ZIP writer · better palette/typography summaries · more fixtures (hostile, lazy-loading, infinite scroll) · Linux/macOS isolation testing.

## Security issues

Report privately via GitHub's "Report a vulnerability" (see [SECURITY.md](SECURITY.md)). Don't test exploits on third-party sites.

## Releases

Maintainers only. Publishing requires explicit approval and goes through the manual `release.yml` workflow (npm trusted publishing).

By contributing you agree to the [Code of Conduct](CODE_OF_CONDUCT.md) and to license your work under MIT.
