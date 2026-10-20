# Security, Safety, Responsible Use and Licensing

## Threat model
A local CLI opens untrusted remote websites, downloads untrusted assets and emits files subsequently viewed or processed on the user's machine. Threats include SSRF/internal network exposure, malicious JS and SVG, oversized assets, poisoned filenames, accidental leakage of credentials, unexpected form actions, scraping policy violations and dependency compromise.

## Mandatory controls for initial functional release
1. **Network policy:** Only http(s) public destinations by default. Validate redirects and every subrequest, not just initial URL. Resolve IPs and block loopback, RFC1918/private, link-local, ULA, cloud metadata, multicast and other special-purpose addresses. DNS rebinding requires network-level restrictions or a vetted egress proxy in addition to resolver validation. Fail closed where an environment cannot enforce the policy.
2. **Isolation:** No reuse of user's browser data; browser sandbox on; download and popup restrictions; no `file://`, browser extensions or arbitrary permissions.
3. **Read-only intent:** Never submit forms or automatically follow arbitrary action buttons. Disallow unsafe HTTP methods during active capture when compatible with implementation, and document that GET can still cause server side effects.
4. **Budgets:** strict time, pages, scroll, response size, total size, recursion and DOM node limits, and bounded concurrency.
5. **Hostile files:** sanitize SVG, strip executable HTML, escape viewer content, strict viewer CSP; don't execute or `require()` downloaded JS.
6. **Path safety:** don't trust URL paths as ZIP member names; prevent zip-slip, Windows reserved names, Unicode conflicts and overly long filenames.
7. **Credential redaction:** never export cookies, Authorization or sensitive headers; redact token-bearing URL parameters. No saved user profile or local browser passwords.
8. **Robust failures:** detect blocked resources/challenge pages, issue report warnings and stop rather than stealth bypass.
9. **No silent telemetry:** no usage upload or automatic reporting.
10. **Release gate:** test redirect/private-address abuse, data URIs, huge responses, cyclic SVG, malicious filenames, malformed CSS and unexpected browser subprocess failures.

## Respect for target systems
- Public-site mode only in MVP. Crawling must honor robots.txt, rate limits, `Retry-After` and HTTP 429 backoff.
- Do not solve CAPTCHAs, spoof fingerprints to evade access restrictions or scrape behind authentication without explicit authorization.
- Avoid analytics/ad requests where feasible without breaking the page's required functionality.
- Provide an honest and identifiable user agent policy; browser default user agent vs custom identification should be an explicit documented choice.
- Prefer testing owned local fixtures and sites with authorization.

## Copyright, trademarks, privacy
- Our open-source license applies only to **the tool's source code**. Third-party site resources have independent rights.
- Record source URL/date and detectable license indicators per asset. Package a `LEGAL-NOTICE.md` explaining inspection does not imply permission to redistribute/reuse assets.
- Refrain from distributing extracted assets in project tests or marketing without permission. Use self-authored fixtures.
- Personal data may be present in page copy, testimonials and staff imagery. Avoid credentials and state data; consider opt-in redaction modes later.
- The tool exports an inventory and reference package, not a runnable website clone.
- Terms of service and local law may impose further requirements; request qualified legal review when commercializing at scale.

## Open-source project license choices
- **MIT:** short permissive terms, broadly used, easy for adoption. Recommended default for this project if simple broad reuse is desired.
- **Apache-2.0:** permissive with explicit patent license and conditions; good alternative for ecosystem/commercial contributions.
- Decide before public release, confirm contributor/dependency compatibility, then add full unmodified license text with correct copyright holder and year. Do not ship a home-grown rewritten license.
- Until publicly licensed, keep source private to avoid ambiguous reuse rights. Public GitHub != open source licensing.

## Supply chain
- Keep third-party dependencies minimal, pinned lockfile, automated update checks and vulnerability scans.
- npm account 2FA; GitHub 2FA; GitHub Actions CI with narrow token permissions.
- Prefer npm trusted publishing with OIDC and provenance; no long-lived npm publishing token in repo.
- Review `npm pack --dry-run` before publishing; only include built code, license, README, types and essentials.
- No install/postinstall script that silently downloads large browsers or runs unnecessary commands.
