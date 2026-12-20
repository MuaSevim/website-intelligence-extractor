# From a competitor's website to a design brief: a safe, explainable capture pipeline, evaluated on spacex.com

*A project report on the Website Intelligence Extractor · version 0.5.0-alpha.0 · December 2026 · Muhammed Sevim*

> **How to read this document.** Everything stated as a measurement was observed by the tool on the date shown, from one desktop page load of `https://www.spacex.com/`. Interpretations are labelled as such. The tool captured the public home page only; nothing here describes the whole site, the company, or any page that was not loaded. Third-party text, imagery and brand marks are described in my own words and are **not** reproduced in this repository.

---

## Abstract

Web agencies are regularly handed a brief that says, in effect, *"we want something like these four websites"*, with no copy, no brand guidelines and no design system. The usual response is manual: open the sites, take screenshots, eyeball the colors, copy headings into a document. That process is slow, hard to repeat, impossible to audit, and quietly unsafe when it is automated carelessly (a script pointed at the open web inherits every risk of the open web).

This report describes a TypeScript command-line tool, `site-extract`, that captures what a real browser *observes* on a public page (rendered text, images, SVG, fonts, colors, links, metadata) and exports it as an **inventory** with provenance: a human-oriented **design board** (`index.html`) that reads like a brand guideline, a single machine-readable file (`site-profile.json`), design tokens in the W3C format and as CSS variables, a client-ready summary (`brief.md`), the raw manifest, and a ZIP. Every claim is tagged *observed* or *inferred*, every gap is listed, and the browser runs inside a network-isolated container behind a host-side broker that pins and validates every destination.

I evaluate the tool on a deliberately realistic scenario: a (fictional) space agency commissions a website and names SpaceX as an example of what impresses them. The evaluation produced a structured research package from a single command, and, more importantly, **real-world testing exposed five defects that fixture-based testing had not** (a concurrency cap that silently dropped scripts, uninformative diagnostics, a false "partial" status, a fatal timeout on heavy pages, and a mislabelled size limit that also starved font downloads). All five are fixed and covered by tests or live re-verification; this report documents them as findings, not footnotes.

**Keywords:** web capture, design research, browser automation, SSRF defence, provenance, explainable extraction, competitive analysis.

---

## 1. Problem and scenario

### 1.1 The scenario

A space agency wants a new website. They cannot say what they want; they can say what impressed them. They name SpaceX, Rocket Lab, NASA and Blue Origin. The agency's brief is therefore *derived*, not given. The question this project answers is:

> Given a competitor's public site, what can be learned **objectively, quickly and safely**, and what must still be decided by a human?

### 1.2 Why existing approaches fall short

| Approach | What it gives | Where it fails for this job |
|---|---|---|
| Manual review | Taste, judgement | Slow; unrepeatable; no evidence trail |
| "Save page as…" / site mirrors (HTTrack, wget) | A runnable copy | Copies the whole site (legal and ethical overreach); no explanation of *why* a file exists; breaks on JS-rendered pages |
| Screenshot tools | A picture | No text, no tokens, nothing a designer or a model can query |
| Ad-hoc Puppeteer/Playwright scripts | Flexible | No safety model, no schema, no stated limits; each script reinvents partial answers |
| SaaS "design extractors" | Convenience | Closed, non-auditable, third-party processing of the target |

The design goal is therefore narrow and explicit: an **asset inventory**, not a mirror; a **tool whose limits are part of its output**; and a pipeline whose safety properties can be tested.

### 1.3 Requirements

Derived from `AGENTS.md` and `docs/SECURITY_AND_LEGAL.md`; the safety document wins any conflict.

1. **Observe, don't guess.** Use a real browser; record where each finding came from; separate observed facts from inferred roles.
2. **Fail closed.** Block loopback, private, link-local, metadata and `file:` destinations including redirects and subresources, enforced on *resolved* IPs.
3. **Never act.** No form submission, no state-changing clicks, no login/CAPTCHA/anti-bot bypass, GET/HEAD only.
4. **Bound everything.** Pages, time, bytes, requests, DOM nodes, scroll.
5. **Be honest.** No fabricated counts; partial results say so; unsupported features are listed.
6. **Be usable by everyone.** A designer, a strategist and an AI model must each be able to consume the output without help.

---

## 2. System architecture

```
   you ──► site-extract <url>
             │
   ┌─────────▼──────────┐   JSON-lines IPC (bounded, schema-validated)
   │  Host CLI + broker │◄───────────────────────────────┐
   │  PublicTransport   │                                │
   │  · resolve DNS     │                       ┌────────┴─────────────────────────┐
   │  · reject non-public│  request/response   │ Docker container (--network none, │
   │  · pin the IP      │◄────────────────────►│ read-only root, caps dropped,     │
   │  · GET/HEAD only   │                      │ seccomp, non-root)                │
   │  · budgets + queue │                      │  Chromium (sandbox ON)            │
   └─────────┬──────────┘                      │  worker: inspect DOM, CSS, SVG…   │
             │                                 └───────────────────────────────────┘
   ┌─────────▼──────────┐
   │  Exporter (host)   │  directory + ZIP + manifest + report + schemas
   │  profile · viewer  │  site-profile.json · brief.md · index.html
   └────────────────────┘
```

**The central idea** is that the browser never touches the network. Chromium runs in a container with *no* network interface. Every request it makes is intercepted, serialised over a bounded pipe to the host, and re-issued by a *broker* that resolves the hostname itself, rejects any non-public address, **pins** the validated IP for the actual socket (so DNS rebinding cannot swap it afterwards), refuses anything but GET/HEAD, and charges every byte against budgets. Even a fully compromised page therefore has nowhere to go: there is no route, and the only door is a function that says no.

The code is split by responsibility (`packages/core` schemas and policy, `packages/browser` capture and broker, `packages/extractors` DOM/CSS/SVG inspectors, `packages/exporter` profile, viewer and packaging, `apps/cli`), which is what made the targeted fixes in §5 small.

### 2.1 Outputs

| File | Audience | Content |
|---|---|---|
| `index.html` | Humans | Offline design board and control center (Design, Content, Media, Structure, Coverage, Raw data), strict CSP, no network, shows the site's captured fonts in themselves |
| `site-profile.json` | AI and tools | The whole site in one validated file, including a derived `design` section; `basis: "inferred"` marks guesses |
| `design-tokens.json`, `tokens.css` | Designers, developers | Palette with roles, type, radii, shadows, breakpoints and the site's own CSS variables, as W3C tokens and as CSS |
| `brief.md` | Clients, proposals | Readable summary, same facts |
| `manifest.json` / `schemas.json` | Pipelines | Every resource and finding with provenance; JSON Schemas for all of it |
| `report.md` / `report.json` | Anyone deciding whether to trust it | Every blocked request and warning, in plain language |
| `media/`, `copy/` | Designers, writers | Stored assets (SHA-256 deduplicated, byte-original) and flat text |

---

## 3. Safety, legal and ethical model

A scraping tool is only as defensible as its restraint. The model has four layers.

1. **Technical containment** (§2): isolated network, validated destinations, pinned IPs, sandboxed browser, read-only filesystem, bounded budgets.
2. **Inert output.** SVGs are sanitised to a passive subset; the viewer builds its DOM exclusively with `textContent`, validates every `href`, image path and color against allow-lists, and runs under a Content-Security-Policy of `default-src 'none'` with hashed script/style. Hostile fixtures (a `</script>` injection, a `javascript:` link, a CSS-injection color) are part of the test suite and stay inert.
3. **Respectful behaviour.** One page, one load, one user agent that identifies the tool and its repository, redacted query strings, GET/HEAD only, automatic stop on `401/403/429`.
4. **Human judgement about permission.** The tool does not decide whether you *may* use what it finds. It ships a `LEGAL-NOTICE.md` with every export and labels third-party assets as such.

### 3.1 What I did, and did not do, in this evaluation

Before capturing, I read each named site's `robots.txt`.

| Site | What `robots.txt` said | Decision |
|---|---|---|
| spacex.com | No file published (404) | Captured the home page once per variant (desktop, mobile, dark scheme) with pauses between runs |
| rocketlabcorp.com | Allows general agents; publishes content signals (`search=yes, ai-train=no, use=reference`) and disallows named AI-training crawlers | Treated as *reference use only*: one page load, nothing used for model training |
| nasa.gov | Allows all agents; a 1-second crawl delay is requested of one named crawler | One page load; used only as a test of heavy pages (§5.4) |
| blueorigin.com | **Served a bot-verification "security checkpoint" instead of a policy file** | **Not captured.** A challenge page is a protection signal, and bypassing one is outside this tool's rules |

The last row matters for the thesis claim as much as any feature: the tool's invariant is *stop on protections*, so the right test of that invariant was to honour it. Blue Origin remains an open item for a human-led review of their public pages by ordinary browsing.

**Recommended reading of results.** The scenario is competitive *research*. Reusing a competitor's copy, photographs, logo or fonts is not licensed by the fact that they were observable; the deliverable of this process is *understanding* (structure, hierarchy, tone, tokens), not material.

---

## 4. Case study: spacex.com

*Captured 2026-12-20 with `site-extract https://www.spacex.com/ --screenshot`, desktop viewport (1280×800), light color scheme. Status: **partial** (explained in §4.7). All numbers below come from `site-profile.json`.*

### 4.1 Headline numbers

| Measure | Value |
|---|---|
| Pages captured | 1 |
| Rendered text blocks / words | 55 / 295 |
| Headlines | 9 |
| Links | 39 (32 internal, 4 external, 3 social inferred by domain) |
| Stored files | 37: 9 images, 18 SVGs, 9 font files, 1 screenshot (211 findings in total) |
| Distinct colors sampled | 12 observed values, merged into 4 palette colors |
| Site-declared design tokens | 16 CSS custom properties and 1 width breakpoint (961 px) |
| Logo candidates | 2 inline-SVG wordmarks (header link to the home page; footer brand label) |
| Requests blocked | 8 (1 analytics POST, 5 videos and 2 images over the 1 MB per-file limit), all listed with reasons |
| Structured data (JSON-LD) | none |
| Contact points (email/phone) | none on this page |

### 4.2 Information architecture

The primary navigation, as rendered, runs: **Vehicles · Human Spaceflight · Starlink · Starshield · SpaceXSI · Terafab · Company · Shop**, followed by an **Upcoming Launches** widget with a live countdown. Observations:

- The first four items are *products or programmes*, organised by what the customer buys or joins, not by department.
- "Company" collects the institutional pages (Careers, Content, Investors, Mission, Sites, Updates). Corporate material is deliberately pushed one level down.
- Links on the page reach suppliers, the privacy policy, and rideshare/mission-booking pages: **commercial intent is present from the first screen**, with distinct calls to action for rideshare customers and human-spaceflight customers.
- There is a **time-sensitive element** in the global navigation (the launch countdown). It gives the home page a "something is happening now" quality without a carousel.

Second level (from link text): vehicles (Dragon, Falcon 9, Falcon Heavy, Starship, Starfall), human spaceflight (Overview, Space Station, Earth Orbit, The Moon, Mars & Beyond), plus Starshield, supercomputing/AI pages and an investor-relations subdomain.

### 4.3 Content strategy

The page is a vertical sequence of **nine headed sections**, each introduced by a single `h2` of a handful of words. In order, the outline reads as: a lead story about the most recent flight → a mission statement → what the company is revolutionising → the launch business → human spaceflight → satellite internet → supercomputing → orbital compute. Patterns worth noting:

- **Short, declarative headlines**, no marketing adjectives stacked together.
- **One idea and one call to action per chapter**; verbs such as *Watch*, *Learn*, *Explore*, *Join*, *Reserve*.
- Only **295 words** of rendered text on the whole page. The page persuades through imagery and structure, not paragraphs.
- The page's meta description is a two-sentence statement of what the company does and why it exists (see `identity` in the profile): the positioning is stated plainly rather than implied.

### 4.4 Visual language: the design system as measured

The control center's **Design** tab turns the capture into a system. All figures below are read from `site-profile.json` → `design`; roles are inferred labels.

| Aspect | Observation | Basis |
|---|---|---|
| Canvas | `#000000` covers 99.5% of the sampled opaque background area | observed (computed styles weighted by on-screen area), role inferred |
| Text | `#f0f0fa`, a cool off-white, carries 74% of the text weight; pure white carries 20% (emphasis: buttons, active states) | observed, role inferred |
| Accent | **None.** No saturated color is sampled. The one saturated value is the browser's default link blue, which the tool deliberately ignores | observed; the "monochrome" reading is inference |
| Contrast | All 4 observed text/backdrop pairs pass WCAG AAA (17.95 : 1 to 21 : 1) | computed from observed pairs; text over photographs and video cannot be measured and is excluded |
| Typeface | **D-DIN** (a DIN-style technical grotesque) in 3 formats and several weights, plus Roboto Mono on 46 uppercase 16 px labels; 9 font files stored | observed |
| Type scale | 12 distinct styles from 10 px to 66.56 px: two display headings (66.56 and 56 px, regular weight), 24.8 px lead text, 16 px body, and a dense ladder of 12 to 14.4 px labels; navigation labels are 13 px, bold, uppercase, tracked at about 0.09 em | observed |
| Shape | Corner radii of 2 px (10 elements), 8 px, 4 px, and one circle (`50%`); **no box shadows at all** | observed |
| Site-declared tokens | A transparency ramp: the ink color `#f0f0fa` declared at 10, 15, 30, 35, 50, 60, 70, 80, 90 and 100% alpha, plus matching gray and black ramps | observed (CSS custom properties) |
| Imagery | The stored images are photographs (launch sites, vehicles, planets, crew); the hero screenshot shows a full-bleed dark scene | observed |
| Motion | Several autoplay background videos (not captured; see §4.7) | observed (blocked URLs) |
| Logo | An inline-SVG wordmark linked to the home page in the navigation, with a second brand mark in the footer | inferred from two independent signals (placement, home link) |

**Design reading (interpretation).** The system gets its authority from *restraint*, and the tokens confirm it is deliberate: there is effectively one ink color used at different opacities on a black stage. No accent color, no shadows, almost no rounding (2 px), one type family with a long ladder of small sizes. The "palette" is a lighting decision, not a color scheme, and a designer copying the *effect* needs the discipline (one ink, many alphas, sharp corners, flat surfaces), not any particular asset.

### 4.5 Technical observations

- The page is client-rendered and asset-heavy; text only exists after scripts run (a naive HTTP fetch would see almost none of it), which is exactly why a browser-based capture was needed.
- Images are served from a separate content domain with long hashed filenames and responsive variants.
- Analytics/real-user-monitoring beacons are fired as POST requests; the broker refuses them (the capture is, by design, silent).
- Fonts are self-hosted in multiple formats, so a designer can read the family and weights even though the files themselves are not reusable without a licence.

### 4.6 The deliverable: from capture to design brief

The point of the exercise is the move from *observation* to *decision*. A brief for the fictional space agency, using only what this capture supports:

1. **Structure the site around audiences, not departments.** Lead with what visitors can *do* (launch, fly, partner, join) and push institutional content to a secondary menu.
2. **Open with one live, factual element** (next mission, next event) in the global navigation instead of a carousel.
3. **Write each section as one short headline, one sentence of proof, one action.** Budget roughly 300 words for a home page.
4. **Let photography carry emotion; keep color to a stage and a text tone.** Choose a single accent only if the agency has an identity reason to.
5. **Pick one technical sans family with a deliberate weight scale**, and license it; do not hotlink or reuse the competitor's.
6. **Plan for heavy media from day one:** the competitor's own page ships large video, which this tool could not capture. Performance budgets must be set by the new site, not inferred from the old.

Items 1–6 are the *judgement* layer. The tool supplies the evidence; a designer owns the decisions. Nothing in the list requires, or recommends, reusing any of SpaceX's assets.

### 4.7 What the capture could not see (coverage)

The status was `partial`, and the control center's Coverage tab says exactly why:

- **Five videos** and **two large images** exceeded the 1 MB per-file limit: reported, not stored.
- **Declared but never requested fonts:** the stylesheet names bold and pro variants of the typeface that the home page never loaded, so they are not in the capture (warning `FONT_NOT_LOADED`).
- **POST beacons** blocked by design.
- **One DOM image did not decode** in time.
- **Text over imagery is not evaluated for contrast.** Only text on a solid backdrop can be measured, so the contrast result covers the text-on-black pairs, not the headings set over photographs and video.
- **Inline `<style>` blocks are not read for tokens**; only stylesheets the page loaded over the network are.
- **One page only.** Other pages were never loaded; `--scope site --max-pages 5` exists for a bounded, `robots.txt`-aware crawl of up to five pages.
- **Not supported at all:** video, audio, animation/scroll-linked behaviour, hover states, closed shadow DOM, authenticated content.

### 4.8 Variants

Two additional captures (mobile 390×844, dark color scheme) were run with an earlier build of this version and are quoted for comparison only: the mobile capture produced 37 resources and 116 findings (fewer findings than desktop; I did not investigate why), and the dark-scheme capture produced the same counts as desktop at the time (28 resources, 165 findings). I did not diff the palettes, so I make no claim about how the site responds to `prefers-color-scheme`.

### 4.9 Figures

The control-center screenshots of this capture contain the target's imagery, so they are **generated locally and kept out of git**. Regenerate them with:

```bash
node dist/apps/cli/src/index.js https://www.spacex.com/ --screenshot --out exports/thesis/spacex
node scripts/capture-figures.mjs exports/thesis/spacex exports/thesis/figures
```

| Figure file | Shows |
|---|---|
| `fig1-design-top.png`, `fig-design-full.png` | Design board header, screenshot beside the "design DNA" summary |
| `fig2-color.png` | Palette ribbon by real share, swatches with roles, contrast tiles |
| `fig3-type.png` | Type scale set in the captured D-DIN font files |
| `fig4-shape.png`, `fig5-tokens.png` | Radii and shadows; site CSS variables and breakpoints |
| `fig6-marks.png`, `fig7-voice.png` | Logo candidates, imagery, headlines and navigation labels |
| `fig8-content.png` … `fig12-raw-data.png` | Content, Media (and `fig-media-detail.png`), Structure, Coverage, Raw data |
| `fig-design-dark.png`, `fig-color-dark.png` | Dark theme |
| `fig-design-mobile.png`, `fig-color-mobile.png` | 390 px layout |

Screenshots from an **owned, invented demo site** (`--fixture --fixture-name brand`; safe to publish) are in `docs/images/` and embedded in the README.

---

## 5. Evaluation: what real sites taught the tool

Fixture tests proved the pipeline; **real sites broke it five times**. For a tool whose promise is honesty, each defect was also a *dishonesty* (the output claimed less, or more, than the truth).

| # | Found by | Symptom | Root cause | Fix | Verification |
|---|---|---|---|---|---|
| 5.1 | First SpaceX capture | 6 findings, no copy, scripts/CSS/fonts missing | Broker **rejected** the 5th concurrent request instead of queuing it, so the page's own scripts were refused | Bounded FIFO queue behind the same 4-connection ceiling (abort-aware) | Unit test (10 parallel, peak ≤ 4); re-capture: 6 → 165 findings, 56 copy blocks |
| 5.2 | Reading the first report | "Request blocked under network policy" with no URL or reason | Message built without context; raw error text must not cross the isolation boundary | Fixed vocabulary of reasons, mapped host-side (`describeFailure`); URL included | Unit tests; live report now states *which* request and *why* |
| 5.3 | `example.com` capture | Marked `partial` | An empty `data:,` favicon and a *disclosed, harmless* SVG sanitisation counted as failures; huge inline base64 URLs bloated the manifest | Informational codes excluded from status; inline images stored as files with a compact descriptor | Tests; `example.com` now `success` |
| 5.4 | NASA home page | `failed`: 49 files fetched, **0 findings** | The page never fired `load` inside the 15 s budget; one timeout discarded everything | Navigate to `domcontentloaded`, wait a bounded share of the budget for `load`, then continue with a `PAGE_LOAD_SLOW` warning; default budget 15 s → 30 s (max 60 s) | Regression test with an owned page whose image never answers; re-capture: `partial`, 101 files, 727 findings |
| 5.5 | Reading SpaceX's coverage | Fonts of a few KB reported as "larger than the 1 MB per-file limit"; fonts missing | (a) One message covered two different limits. (b) Bytes of *rejected* oversized files were still charged to the 10 MB aggregate, so seven rejected videos exhausted the budget before fonts were fetched | Separate message for the aggregate limit; rejected downloads are refunded | Unit test for the message; re-capture: font files stored 2 → 9; no more "larger than 1 MB" mislabels |

**Methodological note.** Four of these five defects produce *plausible-looking* output. A designer would not have noticed that 5.1's palette was missing, only that the site "looked dark". This is the strongest argument for putting a **Coverage** tab and a status banner at the same prominence as the data: the user needs a way to find out that the data is thin.

### 5.1 Found while building the design board

Building the design layer surfaced four more defects, all caught on the owned `brand` fixture or on real data before release:

| # | Symptom | Cause | Fix |
|---|---|---|---|
| a | A 1 : 1 contrast "failure" for dark text on a white card | Text on a transparent element was evaluated against the page canvas, not the card behind it | The extractor now records the effective backdrop (nearest opaque ancestor background) |
| b | The browser's default link blue labelled "accent" or "muted" | A saturation heuristic cannot tell a brand color from an unstyled link | Default link colors are excluded; the board says "monochrome" when no accent exists |
| c | Pure white labelled "muted" | The rule ignored that white has *higher* contrast than the text color | Muted colors must be dimmer than the text color |
| d | The white SpaceX wordmark was invisible on the viewer's light checker background | A UI default that did not respect the content | Logos open on the site's own canvas color, with Light, Dark and Checker alternatives |

### 5.2 Verification gates (all green at this version)

- Type check, lint (ESLint 9), build.
- 53 automated tests: schemas, SVG sanitiser, broker policy (private/mixed DNS answers, pinned resolution, ports, credentials, methods), IPC framing, queue, capture of owned fixtures, crawl, viewer security (hostile input stays inert, including hostile radius, shadow, letter-spacing and CSS-variable values; images and fonts load under the CSP; zero network requests; zero console errors), design-system derivation (merging, roles, accent honesty, backdrop contrast, token export), profile/brief construction.
- Package check: build the tarball, install it in a clean directory, run the installed binary.
- Isolation test (Docker): TCP/UDP egress, capabilities, seccomp, read-only root probes; owned capture; private-destination denial; ZIP verification.
- Continuous integration on Linux, macOS and Windows with Node 22.14 and 24; dependency audit clean.

### 5.3 Threats to validity

- **n = 1 for the main case.** One site, one page, one day. Other sites will break other assumptions (this project has just demonstrated that).
- **Capture is a snapshot.** SpaceX's page changes continuously (the launch countdown differed between my own runs).
- **Inference is weakest where it matters most.** Palette *roles* and logo identification are heuristics; they are labelled `inferred`. The logo heuristic needs two independent signals and was calibrated on one fixture and one real site.
- **I am the author and the evaluator.** An independent replication would be more convincing; the commands are in §8 so someone can do it.

---

## 6. Discussion

**Observation beats instruction.** The brief a client can give is "like those"; the brief a designer needs is a ranked palette, a type scale, an outline and a sitemap. A capture tool converts the former into the latter without anyone copying anything.

**Honest incompleteness is a feature.** The most useful screen in the control center turned out not to be the gallery but Coverage. It is the difference between a research aid and a plausible-looking fiction.

**Safety by construction is cheap when it is the first design decision**, expensive when retrofitted. The broker/container split cost one IPC protocol and a queue; in exchange the tool can be pointed at hostile pages without a threat model that depends on the page behaving.

**Respect is operational.** Reading `robots.txt` revealed three different postures: no policy, an explicit reference-use policy, and an active challenge. A tool that treats them identically is not respectful; one that cannot be configured to stop is not safe.

---

## 7. Limitations and future work

| Gap | Why it matters | Direction |
|---|---|---|
| Video/audio/animation not captured | Motion is a large part of SpaceX's feel | Record poster frames and metadata (duration, dimensions, codec) without downloading the media |
| Contrast of text over photos and video is not measured | Hero text usually sits on imagery | Sample the rendered pixels behind text in the screenshot (read-only) |
| Inline `<style>` tokens are not read | Some sites define variables only inline | Read `document.styleSheets` of same-origin inline styles |
| One page per run by default | A brand lives across templates | Multi-page profile merge; template detection |
| 1 MB per file, 10 MB total | Real pages are heavier | Per-kind budgets (never starve fonts and CSS for photos); user-configurable within hard ceilings |
| No interaction states | Hover/focus/expanded menus are part of the system | Opt-in, read-only state probing of navigation only |
| Palette roles are statistical | "Brand color" ≠ "most frequent color" | Cluster by area-weighted visibility; keep `inferred` |
| Fonts are shown only when the file was captured | Heavy or licensed font files are skipped by the size limit | Per-kind budgets (fonts first); never fetch beyond limits |

---

## 8. Reproducibility

Requirements: Node ≥ 22.14, pnpm, Docker (Linux containers).

```bash
pnpm install
pnpm build
pnpm isolation:build                       # builds the network-isolated capture image
node dist/apps/cli/src/index.js https://www.spacex.com/ --screenshot --out exports/thesis/spacex
# open exports/thesis/spacex/index.html   (also: site-profile.json, brief.md, report.md)
pnpm typecheck && pnpm lint && pnpm test && pnpm test:package && pnpm test:isolation
```

Please run public-site captures only on sites you are entitled to examine, at low frequency, after reading their `robots.txt` and terms.

---

## 9. Conclusion

The tool met its narrow goal: turning a public competitor page into a structured, explainable, safe-to-share research package from a single command, with every limitation stated. Its most valuable test was not the unit suite but contact with real sites, which found five defects that all had one thing in common: the tool had reported something *confident* that was not true. Fixing them made the software better; **documenting them is what makes its other claims credible.**

---

## Appendix A. The `site-profile.json` shape

```text
profileVersion · about · site{url,host,capturedAt,status,title,description,pagesCaptured,viewport,colorScheme}
identity{openGraph, structuredData[]}
brand{colors[], paletteSummary(basis:inferred), typography[], logoCandidates[], icons[]}
content{headlines[], sections[], counts}
navigation{internal[], external[], social[](inferred), contact{emails,phones}}
media[]  pages[]  coverage{requestsObserved, requestsBlocked[], warnings[], unsupported[], caveat}
files{viewer,manifest,report,brief,plainText}  rights
```

Full schema: `docs/SCHEMA.md` and `schemas.json` inside every export.

## Appendix B. Statement on third-party material

SpaceX, Rocket Lab, NASA and Blue Origin and their marks belong to their owners. They are named here to describe a research scenario and a test of the tool's behaviour. No affiliation, endorsement or permission is implied. Captured assets are not redistributed from this repository.
