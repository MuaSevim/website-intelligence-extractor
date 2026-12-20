# Case study: benchmarking a competitor's site for a client brief

**Scenario.** A space-industry client wants a new website but supplies no design, copy or assets — only the names of sites they admire. We need something concrete to start from.

**Method.** One low-rate, single-page capture of a public home page (`robots.txt` published no rules), run through the isolated browser. No login, no crawl, no clicking. Command:

```powershell
node dist/apps/cli/src/index.js https://www.spacex.com/ --screenshot --out exports/benchmark
```

Result: status `partial`, **165 findings, 27 stored resources** (56 copy blocks, 42 links, 27 style samples, 12 images, 9 font declarations, 17 SVGs). The report listed what was *not* captured: an analytics `POST` (the tool never sends POSTs), six videos and two large images over the byte cap.

## What the capture tells a designer (observations, not endorsements)

| Area | Observed | Use in our brief |
|---|---|---|
| **Narrative structure** | Home page is a sequence of full-bleed sections, each led by one short H2 stating a mission ("Making life multiplanetary", "Advancing human spaceflight", …) | Propose a mission-led scroll story with one claim per section |
| **Information architecture** | Primary nav groups: vehicles → human spaceflight (station / orbit / moon / Mars) → connectivity → compute; footer: careers, investors, updates, mission, sites | Map our client's programs into 3–4 top-level groups; keep investors/careers in the footer |
| **Palette** | Near-black background; off-white text (`rgb(240,240,250)`) at 80–100% opacity; white used sparingly; almost no accent colour | Dark, photography-led theme; hierarchy through opacity, not colour |
| **Typography** | One geometric sans family (D-DIN) used for body and bold, upper-case nav labels; one mono face (Roboto Mono) for data | Pick a licensed geometric sans + mono pair — *do not reuse their font files* |
| **Imagery** | Large desktop hero photography, 600×600 square cards, video heroes | Budget for original photography/video; none of theirs can be reused |

## Honest limits
- A home page is one slice. For pricing/program pages, run `--scope site --max-pages 3` and read the report.
- Computed styles are observations from the rendered page; they do not reveal the company's design system or intent.
- Videos, animation and scroll behaviour are not captured. Use the screenshot and a human review for motion.

## Rights and ethics
Everything captured belongs to its owner. Use captures as **research and inspiration** — structure, tone, hierarchy — never as source material for the client's site. Do not commit or redistribute captured images, fonts, logos or copy; the exports are git-ignored for that reason. Write original copy and commission original assets.
