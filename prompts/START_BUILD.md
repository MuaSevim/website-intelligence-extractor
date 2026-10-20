# Prompt to paste into OpenCode / Astra

You are my senior principal engineer for this repository. This folder contains the full build handoff for a new open-source **Website Intelligence Extractor**. I want you to **implement** it step by step, not merely produce more planning documents.

FIRST:
1. Read `README.md`, `AGENTS.md`, and all files under `docs/`. Treat them as the product and engineering spec, especially security invariants and roadmap gates.
2. Inspect the repository and toolchain. Describe the immediate M0 implementation plan briefly, including the files to create.
3. Implement **M0** fully: TypeScript/pnpm workspace, working CLI shell, Zod schemas, validation, safe network policy design, test fixture server, Vitest tests, build/typecheck/lint scripts, a usable README and `PROGRESS.md`.
4. Actually run tests/build/typecheck/lint and fix failures. Do not report success if commands weren't run. Record results, limitations and choices.
5. Continue to **M1** only after M0 gates pass. Build an actual Playwright browser capture and a real small ZIP based on local fixtures; run an end-to-end smoke test.

WORKING MODE:
- Don't ask questions unless blocked by a security-sensitive action, a truly ambiguous product decision, or missing permissions/dependencies.
- Focus on a small, real, reliable vertical slice before advanced features.
- Do not write fake demo results, hardcoded extraction data, or placeholder tests that always pass.
- Never publish npm, create public GitHub repositories or interact with real third-party websites without asking me.
- Use only locally owned test fixtures for automated extraction runs.
- Preserve browser/network/file-system safety requirements from `docs/SECURITY_AND_LEGAL.md`. If public-network SSRF safety isn't enforceable yet, disable arbitrary public URL extraction and describe the restriction; never fake enforcement.
- Maintain `PROGRESS.md`, milestone checkboxes and `docs/DECISIONS.md`.
- After completing M1, stop and give me: what runs, how to run it, test output, ZIP location, limitations and the next milestone.

Go ahead and start coding.
