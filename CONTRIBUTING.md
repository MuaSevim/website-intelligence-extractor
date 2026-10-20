# Contributing

Use Node >=22.14 and the pinned pnpm version. Follow the Windows setup in README, then run `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test`, and `pnpm test:package` before opening a pull request.

Use only owned fixtures for automated extraction tests. Preserve fail-closed public mode and all controls in `docs/SECURITY_AND_LEGAL.md`. New findings need provenance, strict schemas, budgets and meaningful fixture assertions. Never commit generated exports, dependencies, build outputs or captured third-party assets.

Document format changes in `docs/SCHEMA.md` and milestone results in `PROGRESS.md`. CI runs Windows/Linux on Node 22.14 and 24; locally passing checks do not establish cross-platform success until CI runs.

No publish workflow is configured. An npm release requires maintainer approval and verification of the exact packed tarball. The internal workspace packages remain private; the root package is the CLI distribution.
