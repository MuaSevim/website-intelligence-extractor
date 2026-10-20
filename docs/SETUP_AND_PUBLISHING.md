# Local Setup, GitHub, npm and License Checklist

## What is required *before* coding?
**Required:** Node.js, package manager, OpenCode/Astra access and a browser/Playwright installation eventually. **Not required:** npm account, existing npm package, GitHub repository, domain, company or license filing.

## Step A — Prepare your machine
1. Install a maintained Node.js release; prefer Node >=22.14 for compatibility with npm trusted publishing later (latest compatible patch is better). Run `node --version`, `npm --version`.
2. Install Git. Run `git --version`.
3. Install pnpm via a documented supported mechanism or let the agent select/install project-local package tooling. Run `pnpm --version`.
4. Install and configure OpenCode with the model/provider you use. Open project root; OpenCode reads root `AGENTS.md`.
5. Copy/unzip this handoff to an empty folder. Do not run `npm publish`.
6. Paste `prompts/START_BUILD.md` into OpenCode (the file's instructions are designed to be copied into chat).
7. After Playwright dependency is added, run `pnpm exec playwright install chromium` if needed. Playwright requires compatible browser binaries and documents explicit installation.

## Step B — GitHub (recommended when ready, but can be local first)
- Run `git init`, commit files, configure `.gitignore` for `node_modules`, `dist`, `.env`, generated exports, temp files.
- Create a **private** GitHub repo optionally; push to it once you have code and tests.
- Before making public: review credentials, sensitive logs/test resources, README, SECURITY.md and LICENSE.
- Add branch protections and CI, dependency update automation as the project grows.
- GitHub's license chooser can add MIT/Apache-2.0 automatically.

## Step C — License choice
- Recommended for broad adoption: MIT. Alternative: Apache-2.0 for explicit patent grants.
- Choose only when copyright owner is clear; use standard license text in `LICENSE`, set package.json `license` metadata accordingly.
- Do not copy proprietary fonts/images into your repository as demo fixtures.
- Tool licensing does not grant rights to website resources collected by the tool.

## Step D — npm (only near public release)
1. Create a free account at https://www.npmjs.com/ and enable 2FA.
2. Choose a distinctive package name and check availability on npm and GitHub. `site-extract` in examples is **not verified available**.
3. Ensure `package.json` has unique name, version, description, license, bin entry, files allowlist, repository URL, types and Node engines.
4. Validate `npm pack --dry-run` and inspect tarball contents; test local package installation and `npx` behavior on clean machine.
5. Decide whether package is unscoped or scoped (`@your-org/name`). Scoped public packages require `--access public` when appropriate.
6. Prefer npm trusted publishing via GitHub Actions OIDC, configure after the package/repo and publishing workflow exist. Check current npm versions and requirements; as of this report, docs require npm >=11.5.1 and Node >=22.14 for trusted publishing.
7. Require maintainer 2FA and keep publication user-approved; do not store plaintext npm tokens in repo.

## Publishing is a **separate phase**
A locally runnable CLI is not automatically available through `npx <name>` from npm. During development, invoke it with `pnpm dev -- <url>`, `node apps/cli/dist/index.js <url>`, or a command established in implementation. Only a published package makes public `npx <name>` work.

## Official documentation
- OpenCode project rules: https://docs.opencode.ai/docs/rules/
- Playwright browser installs: https://playwright.dev/docs/browsers
- npm trusted publishing: https://docs.npmjs.com/trusted-publishers/
- npm 2FA: https://docs.npmjs.com/about-two-factor-authentication/
- GitHub licenses: https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/adding-a-license-to-a-repository

## Legal note
Practical project planning, not jurisdiction-specific legal advice. If a company will own the project, resolve contributor ownership/licensing before public publication.
