# Security policy

Public URL capture requires a non-root Docker Linux container with networking disabled and a separate pinned-IP public-address broker. The container namespace, sandboxed fixture capture, forbidden destinations and ZIP output have been tested on Docker Desktop. Private URL capture remains prohibited except the bundled owned-fixture test harness. Playwright request routing alone is not the isolation boundary. See `docs/NETWORK_ISOLATION.md` for details and limits.

Please report suspected vulnerabilities privately using GitHub's **Report a vulnerability** option when available, rather than including credentials or exploit details in public issues. If private reporting is unavailable, open a minimal issue requesting a private contact without disclosing the exploit.

Supported development line: the latest unreleased alpha on `main`. See `docs/SECURITY_AND_LEGAL.md` for the threat model and required controls. Do not test suspected vulnerabilities against third-party sites.
