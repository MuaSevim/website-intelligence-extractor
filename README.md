<div align="center">

# ✦ Website Intelligence Extractor

**Point it at a website. Get back everything it publicly shows — organized, searchable, and traceable to its source.**

[![CI](https://github.com/MuaSevim/website-intelligence-extractor/actions/workflows/ci.yml/badge.svg)](https://github.com/MuaSevim/website-intelligence-extractor/actions/workflows/ci.yml)
![license](https://img.shields.io/badge/license-MIT-blue) ![node](https://img.shields.io/badge/node-%E2%89%A522.14-green) ![status](https://img.shields.io/badge/status-alpha-orange)

</div>

A real Chromium browser visits the page inside a locked-down container, watches what loads, and exports a tidy **ZIP + offline viewer**: the copy, headings, images, logos, icons, fonts, colors, typography, metadata and links — each with a note on *where it came from* and whether it was **observed** or only **inferred**.

> It builds an **inventory**, not a clone. Nothing is run from the captured site, and nothing is claimed as "complete" unless it truly was.

## ✦ What you get

One folder, three ways to use it — pick whoever is reading:

| For | Open | What it is |
|---|---|---|
| 👩‍🎨 **People** | `index.html` | A visual **design board and control center**: palette by real use, contrast, type set in the site's own font, radii and shadows, the site's CSS tokens, logo and imagery, plus content, media, structure and plain-language coverage. Offline, light/dark, mobile-friendly. |
| 🤖 **AI & tools** | `site-profile.json` · `design-tokens.json` · `tokens.css` | **Everything in one file** (identity, palette, type scale, copy, links, media, coverage; observed facts kept apart from `basis:"inferred"` guesses) plus **design tokens** in the W3C format and as CSS variables. Schema included. |
| 📄 **Clients & docs** | `brief.md` | A readable summary you can paste into a proposal. |

<p align="center"><img src="docs/images/control-center-design.png" alt="Design board: screenshot, design DNA, palette" width="860"></p>
<p align="center"><img src="docs/images/control-center-type.png" alt="Typography set in the captured font" width="425"> <img src="docs/images/control-center-dark.png" alt="Palette and contrast in dark mode" width="425"></p>
<p align="center"><sub>Screenshots are of an invented, owned demo site (<code>--fixture --fixture-name brand</code>).</sub></p>

```
exports/acme/
├── index.html          ← control center (open this first)
├── site-profile.json   ← one-file, AI-ready profile
├── brief.md            ← human summary
├── report.md           ← what worked, what was skipped, and why
├── manifest.json       ← every finding with provenance (schema-validated)
├── copy/  media/       ← extracted text; original images/fonts, sanitized SVGs
├── LEGAL-NOTICE.md
└── ../acme.zip         ← the same, verified
```

## ✦ Try it from npm

```powershell
npx website-intelligence-extractor@alpha --help
npx website-intelligence-extractor@alpha --fixture --fixture-name css-heavy --out demo   # needs: npx playwright install chromium
```

The npm package runs the bundled demo fixtures and the CLI. **Capturing real websites needs the Docker isolation image, which is built from a source checkout** (see below).

## ✦ 60-second start

```powershell
git clone https://github.com/MuaSevim/website-intelligence-extractor.git
cd website-intelligence-extractor
pnpm install --frozen-lockfile
pnpm build

# Try it safely on the bundled demo site (no Docker needed)
node dist/apps/cli/src/index.js --fixture --fixture-name css-heavy --out exports/demo
start exports\demo\index.html
```

To capture a **real website**, start Docker Desktop (Linux containers), then:

```powershell
pnpm isolation:build        # once: builds the sealed browser image
node dist/apps/cli/src/index.js --doctor
node dist/apps/cli/src/index.js https://example-company.com --out exports/company
```

More: mobile/dark (`--viewport mobile --color-scheme dark`), screenshot (`--screenshot`), small crawl (`--scope site --max-pages 3`).

## ✦ Learn a company from its website

This is the main use case. The step-by-step playbook — brand, messaging, offering, contact points, social links, structured business data — lives in **[docs/USAGE.md](docs/USAGE.md)**.

## ✦ Safe by design

| | |
|---|---|
| 🔒 **Sealed browser** | Chromium runs in a Docker container with *no network*; a host broker validates and pins every destination. |
| 🚫 **No private networks** | Loopback, private, link-local, metadata IPs and `file:` are blocked — including redirects and subresources. |
| 🙅 **No logins, no bypassing** | No cookies, credentials, CAPTCHA or anti-bot circumvention. No form submits or state-changing clicks. |
| 🐢 **Polite** | Hard limits on time, bytes, pages, scroll and DOM. Crawls respect `robots.txt` and rate limits. |
| 🧼 **Inert output** | SVGs are sanitized; the viewer renders text only under a strict CSP. No telemetry. |

Use it only on sites you're allowed to inspect, and respect their terms. Collected assets keep their owners' rights — see [legal notes](docs/SECURITY_AND_LEGAL.md).

## ✦ Docs

| | |
|---|---|
| [Usage & business playbook](docs/USAGE.md) | How to use it, how to read the output |
| [Thesis: spacex.com case study](docs/THESIS.md) | Full write-up: method, safety, findings, defects found on real sites |
| [Case study: competitor research](docs/CASE_STUDY_COMPETITOR_RESEARCH.md) | A shorter walkthrough |
| [Reference](docs/REFERENCE.md) | Flags, exit codes, limits, packaging |
| [Network isolation](docs/NETWORK_ISOLATION.md) | The security boundary |
| [Export schema](docs/SCHEMA.md) | Versioned data format |
| [Contributing](CONTRIBUTING.md) | Set up, test, send a PR |
| [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Roadmap](docs/ROADMAP_AND_TESTS.md) | |

## ✦ Status

Alpha. Tested on owned fixtures and a Docker isolation gate (Windows). Cross-platform CI is configured; real-world site compatibility is not yet claimed. Published on npm as `website-intelligence-extractor@alpha`.

MIT © 2026 Muhammed Sevim · third-party notices in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
