# Extension contracts (experimental)

There is **no stable third-party plugin API** in the 0.x alpha, and none is promised for 1.0.0. Internal workspace packages (`core`, `browser`, `extractors`, `exporter`) are private and may change between any releases.

What is stable and versioned is the **export data format**:

- `manifest.json` (schemaVersion), `report.json` and `schemas.json` inside every export. Consumers should validate against the `schemas.json` shipped in the same export.
- Findings are a discriminated union on `type`. New variants may be added in a minor schema version; consumers must treat unknown `type` values as opt-in-to-upgrade (strict) or ignore them (lenient) by choice.

## Internal extractor shape (informational)
An extractor takes observed browser output (DOM snapshot, stylesheet text, registered resources) and returns `Finding` objects that reference `Resource` IDs and carry provenance (source URL, selector or observation label, viewport/colour scheme). Extractors must be pure with respect to the network: all fetching goes through the policy-enforcing registry. Third-party code loading is intentionally out of scope until a sandboxed plugin model is designed and reviewed against `docs/SECURITY_AND_LEGAL.md`.
