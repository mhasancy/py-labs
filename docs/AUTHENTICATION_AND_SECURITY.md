# Authentication and security

The v2.0 release extends the P0/P1 security implementation with the P2 operations and performance changes. Use [Authentication and security runbook](IMPLEMENTATION_AUTH.md) for current configuration, complete source paths, migration steps and validation gates.

Developer invariants are in [AGENTS.md](../AGENTS.md). Read the [deployment checklist](DEPLOYMENT_CHECKLIST.md), [actual testing evidence](TESTING_EVIDENCE.md), [API contracts](API_CONTRACTS.md) and [security fix register](SECURITY_AUDIT_SUMMARY.md) before deploying. Older audit/test reports describe historical snapshots, not the state of this release.

## Embedded public links (plan T11, owner answer Q4, 2026-12-14)

Other websites may frame one route only: `/p/<id>/embed` (`src/app/p/[id]/embed/route.ts`). The middleware sends `frame-ancestors *` for exactly that path; every other route keeps `frame-ancestors 'self'` (plus `PUBLIC_EMBED_ORIGINS` on `/playground`, `/reference` and `/cheatsheets`). `tests/security/embed-headers.test.ts` holds this.

Security review of the frame:

- The embed is a standalone HTML document with no script, no form, no sign-in state and no control that changes anything, so framing it gives a clickjacking page nothing to press. Its two links open PyLabs in a new tab (`rel="noopener noreferrer"`).
- It reads through `readPublicCode`, like `/p/[id]`: unknown ids, turned-off links, quarantined or deactivated owners and unpublishable files give the same 404 with no code, and every open is charged to the per-IP `publiclinks` budget. Code and file names are HTML-escaped; the owner appears only as `publicName`.
- It sets no cookie: the middleware skips session renewal on this path, and a third-party frame does not send the SameSite=Lax session cookie anyway. Responses are `private, no-store`, `nosniff` and `noindex`.
- Styles come from one nonce-bearing `<style>` element under the normal CSP; colours are CSS system colours.

Runner rules (why the embed has no Run button): the runner Worker sends `frame-ancestors` with only `RUNNER_ALLOWED_ORIGINS` (`runner/src/worker.ts`), and browsers check that rule against every ancestor, including the outside website. Running code inside another website would need the runner to accept any ancestor. Its postMessage checks (exact parent origin, source, run id, capability token) would still bind it to the PyLabs embed, but it is a change to the runner boundary that needs its own owner decision and review. Until then, "Run it on PyLabs" opens the program in the reader's own Playground.
