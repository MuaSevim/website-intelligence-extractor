# Website inventory

- **index.html** — open this: the offline control center (overview, brand, content, media, navigation, coverage, explorer).
- **site-profile.json** — everything in one structured file for AI and tools. Observed facts are separated from `basis: "inferred"` guesses; read `coverage` first.
- **brief.md** — readable summary to paste into a document.
- **manifest.json / report.json** — raw findings with provenance, and what was blocked or skipped.
- **media/** — stored images, fonts and sanitized SVGs; **copy/** — extracted text.

This is an inventory of what a browser observed, not a runnable mirror. Raster/font files are byte originals; SVGs are sanitized derivatives with source hashes. Selectors ending in :observation(n) are traversal labels, not CSS selectors.