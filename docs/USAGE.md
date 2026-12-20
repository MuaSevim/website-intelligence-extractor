# Usage guide

## 1. Install once

Requirements: Node ≥ 22.14, pnpm, Git. For real websites also **Docker Desktop (Linux containers)**.

```powershell
git clone https://github.com/MuaSevim/website-intelligence-extractor.git
cd website-intelligence-extractor
pnpm install --frozen-lockfile
pnpm exec playwright install chromium   # only needed for the bundled demo fixtures
pnpm build
pnpm isolation:build                    # real-site capture only; takes a few minutes
```

Check readiness any time: `node dist/apps/cli/src/index.js --doctor`.

## 2. Capture

```powershell
# one page
node dist/apps/cli/src/index.js https://example-company.com --out exports/company

# add a phone-sized, dark-mode view and a screenshot
node dist/apps/cli/src/index.js https://example-company.com --viewport mobile --color-scheme dark --screenshot --out exports/company-mobile

# up to 3 same-origin pages (robots.txt respected, 1 req/s)
node dist/apps/cli/src/index.js https://example-company.com --scope site --max-pages 3 --out exports/company-site
```

`--out` must be new; existing folders are never overwritten. Exit codes: `0` ok · `1` runtime failure · `2` bad arguments · `3` blocked by policy · `4` partial capture (read `report.md`).

## 3. Read the result

1. **`index.html`** — search copy, images, styles, metadata and provenance. Everything is shown as inert text.
2. **`report.md`** — the honest summary: skipped items, blocked requests, unsupported features. *Read this before trusting coverage.*
3. **`manifest.json`** — all findings. Each has a `kind`, the `usages` that found it (page, selector, viewport, color scheme, how it was discovered) and links to files in `media/`.

Quick queries in PowerShell:

```powershell
$m = Get-Content exports/company/manifest.json | ConvertFrom-Json
$m.findings | ? kind -eq 'copy'  | % text | Select-Object -Unique   # all text
$m.findings | ? kind -eq 'link'                                      # outbound/nav links
$m.findings | ? kind -eq 'style' | % color | Group-Object | Sort-Object Count -Desc   # colors
$m.findings | ? kind -eq 'structured-metadata'                       # JSON-LD
```

## 4. Playbook: learn about a company from its website

Everything below is **information the company itself publishes**. The tool captures it faithfully; *you* interpret it.

| You want to know | Look at | Notes |
|---|---|---|
| **Who they say they are** | `copy` findings with `headingLevel` 1–2; `metadata` (title, description, Open Graph) | Hero headline + meta description are the company's own positioning. |
| **What they sell** | Headings/copy in `region: main`; nav labels (`link` findings); a `--scope site` crawl of 3–5 pages | Pricing, product and "about" pages are the high-value ones — crawl them. |
| **How they look** | `style` findings (colors, fonts), `media/fonts`, logo candidates in `image` findings | Logo detection is a *scored heuristic with evidence*, not certainty. Use `--screenshot` to confirm visually. |
| **How to reach them** | `link` findings (`mailto:`, `tel:`, contact pages), footer copy (`region: footer`) | Only what's on the page. Up to 200 links per page are recorded; query-string values are redacted. |
| **Where else they are** | `link` findings to social/profile domains | Links are observations; verify the accounts are official. |
| **Structured facts** | `structured-metadata` (JSON-LD): organization name, address, logo, `sameAs` profiles | Many sites publish this; many don't. |
| **Mobile vs. desktop messaging** | Re-run with `--viewport mobile`; compare copy | Responsive sites sometimes swap content. |
| **What's behind the banner** | `copy/consent-candidates.json` and `copy/hidden.json` | Kept apart so cookie text doesn't pollute real copy. |

### Suggested workflow

1. Capture the home page (desktop), then mobile + dark if the brand matters.
2. Run a 3–5 page `--scope site` crawl for the About / Products / Pricing / Contact pages.
3. Read `report.md`, open `index.html`, search for keywords (pricing, "enterprise", "careers").
4. Pull colors/fonts/logos from `media/` and `style` findings into your brand notes — checking licenses first.
5. Record the capture date from `manifest.json` (`capturedAt`) — websites change.

### What this tool will **not** do (on purpose)

- Log in, bypass paywalls, CAPTCHAs or bot protection, or read anything non-public.
- Crawl a whole site (hard cap: 5 pages) or run continuously.
- Collect personal data about individuals. If a page lists staff, treat that as the company's publication, not a dataset to harvest — follow privacy law (GDPR/CCPA) and the site's terms.
- Grant you rights to the content. Logos, photos, fonts and copy belong to their owners; `LEGAL-NOTICE.md` ships in every export for that reason.

### Be a good citizen
Capture only sites you're permitted to inspect, keep it low-rate, and don't redistribute their assets. If a site blocks you, stop — the tool stops too.

## 5. Troubleshooting

| Symptom | Fix |
|---|---|
| `--doctor` says isolation unavailable | Start Docker Desktop in **Linux containers** mode, then `pnpm isolation:build`. |
| Exit code 3 | The URL is private/non-http(s) or resolved to a blocked address. That's the safety policy working. |
| Exit code 4 | Partial capture: see `report.md` for blocked/skipped items. |
| "Executable doesn't exist" (fixtures) | `pnpm exec playwright install chromium`. |
| Output folder exists | Choose a new `--out`. |
