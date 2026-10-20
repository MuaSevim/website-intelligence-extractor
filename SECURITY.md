# Security policy

This alpha supports only bundled, owned fixtures. Arbitrary public/private URL extraction is disabled until network-level isolation is implemented and tested. Playwright request routing is not an OS-level egress boundary.

Please report suspected vulnerabilities privately using GitHub's **Report a vulnerability** option when available, rather than including credentials or exploit details in public issues. If private reporting is unavailable, open a minimal issue requesting a private contact without disclosing the exploit.

Supported development line: the latest unreleased alpha on `main`. See `docs/SECURITY_AND_LEGAL.md` for the threat model and required controls. Do not test suspected vulnerabilities against third-party sites.
