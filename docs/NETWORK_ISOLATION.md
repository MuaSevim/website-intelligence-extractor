# Network isolation

## Architecture and current verification status

The new implementation runs Chromium and the capture worker in a non-root Linux container with `--network none`, dropped capabilities, no-new-privileges, a read-only root filesystem, a bounded tmpfs, resource limits and no host mounts. Chromium's own process sandbox remains enabled. A default-deny seccomp profile permits the unprivileged namespace syscalls needed by its sandbox; privileged host-administration syscalls remain denied.

The worker has no external network interface. Before accepting a target it checks its namespace and requires an attempted connection to a documentation-only address to fail with no route. Requests are sent through bounded, schema-validated stdin/stdout messages. A separate host broker resolves **every request**, rejects mixed/private DNS answers, pins the validated address in the socket lookup, preserves normal TLS certificate/hostname validation, permits only GET/HEAD on standard HTTP(S) ports, bounds wire/decompressed bytes and does not follow redirects implicitly. Browser redirect requests return through the broker. The worker receives no cookies, authorization headers, personal profile or host filesystem access.

**Docker Desktop Linux-container verification passed on 2026-11-03:** sandboxed Chromium captured the owned CSS-heavy fixture through stdin/stdout with no external interface, the namespace no-route probe passed, a forbidden-address subresource produced partial diagnostics, and the exported ZIPs validated. The first run identified a seccomp denial of Chromium's sandbox-internal `chroot`; narrowly allowing that syscall fixed it without adding container capabilities or disabling either sandbox.

The public URL command now uses this isolated worker and the public-address broker. It fails closed when Docker/image/namespace prerequisites are unavailable. No third-party website capture has been run during this implementation. Direct TCP/UDP probes and a production-broker denial check are part of the expanded isolation gate; results are recorded in PROGRESS.md after execution.

## Windows verification

Install/start Docker Desktop with Linux containers (administrator approval/restart may be needed), then from the source repository:

```powershell
pnpm isolation:build
pnpm test:isolation
```

The image is built locally from the packed CLI, never fetched implicitly during capture. The Docker build needs network access to install runtime dependencies and Chromium; the capture container does not. Tests use only owned fixtures, including a forbidden loopback subresource, and validate the resulting ZIP. They fail rather than disable Chromium's sandbox if the host cannot support it. Do not use `--privileged`, `--network host`, `--no-sandbox` or an unconfined seccomp profile to make the tests pass.

## Remaining release work

Run the expanded container gate on Docker Desktop and Linux CI and audit broker behavior. OS isolation does not protect against a compromised host/Docker daemon or kernel/container escape. Public third-party site checks remain explicit, user-triggered actions; local fixture results do not prove compatibility with every real website.
