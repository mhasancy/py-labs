# PyLabs security audit, 2 December 2026

**Hold production promotion.** Three application defects have fixes on the local review branch `agent/security-audit-verified`. One affects the integrity of administrator-assisted password recovery. Two affect where a browser can be redirected. The remaining release gates concern secret scanning, hosted configuration and verification of the release candidate in CI.

The review started at `7a0c85e2314f9fdd4088176e6e90fce82dbd500a` on `agent/security-audit`. The two redirect changes and their browser-spec updates were already present. This pass added the recovery fix, strengthened the runner fixture and corrected the migration checklist. The verified branch isolates this work from concurrent changes in the original checkout. [Verification results](../TESTING_EVIDENCE.md#2026-12-02-security-audit-verification-report)

## Findings

Severity describes the behavior before remediation. Each finding is medium because it crosses a real boundary and the demonstrated effect is limited to a recovery operation or a browser destination.

| ID | Priority | Affected surface | Status |
| --- | --- | --- | --- |
| PY-01 | Medium | Administrator-assisted account recovery | Fixed on branch |
| PY-02 | Medium | Sign-in, sign-up and OAuth return navigation | Pre-existing fix verified on branch |
| PY-03 | Medium | Requests arriving on a configured hostname alias | Pre-existing fix verified on branch |

### PY-01. A failed password change could consume a valid recovery grant

A learner who had already obtained approval could lose the grant on a database error. The implementation committed the claim first, then updated the account in a separate write. A credential change between those writes could also be overwritten by the pending reset. Approval and possession of the browser-bound grant were prerequisites. The evidence supports a recovery integrity defect. It does not establish account takeover.

The fix uses one primary-database batch. It claims a matching approved, unexpired grant for an active account, binds the password update to a fresh claim identifier, and clears that identifier before commit. The existing password-change trigger revokes sessions and competing proofs. A failure rolls back the batch, leaving the learner able to retry. Deployment requires no schema change. [Recovery helper](../../src/lib/auth-security.ts) · [Revocation trigger](../../migrations/0009_auth_security.sql)

The SQLite regression forces an error during the credential write and checks the password, grant, session and retry. A concurrent-submission case checks that only the winning password is stored. A separate native D1 fixture checks wrong proof, successful use, replay and final database state. [SQLite tests](../../tests/auth-security.test.ts) · [Native D1 tests](../../tests/database-d1.integration.test.ts)

### PY-02. A normalized return path could leave the app

The authentication helper validated the origin during its first URL parse, then returned the serialized path for a consumer to parse again. A normalized path could acquire a leading double slash and change how the consumer selected the destination. A visitor following a crafted sign-in link could be sent to an unintended site. The reviewed consumers included signed-in navigation and the Google callback.

The fix validates the normalized pathname before returning it. Rejected destinations use the caller's trusted fallback. The regression also exercises legitimate in-app navigation with a query and fragment. [Navigation helper](../../src/lib/auth-navigation.ts) · [OAuth consumer](../../src/app/api/auth/google/callback/route.ts) · [Regression tests](../../tests/auth-navigation.test.ts)

### PY-03. Alias redirects could choose the wrong host

The alias helper built the redirect by resolving the incoming path as a URL reference against the configured app origin. That operation allowed the path to influence the destination host. The route requires a configured alias, and edge normalization affects whether the original input reaches middleware.

The fix constructs a URL from the configured origin and assigns the pathname and query as separate fields. Regression assertions check the destination origin and preservation of the path and query. Confirm the active alias mappings against this revision during staging sign-off. [Alias helper](../../src/lib/canonical-host.ts) · [Middleware](../../src/middleware.ts) · [Regression tests](../../tests/canonical-host.test.ts)

## Coverage and evidence boundaries

The Cloudflare guidance informed the trust-boundary inventory, confidence criteria and independent source review. Claude-Red's reporting guidance informed the impact descriptions, remediation status and retest criteria. Reviewers traced source and regression assertions. Runtime verification used the repository's synthetic database, browser and Worker fixtures. This was a scoped defensive assessment. The earlier external Cloudflare skill run contains setup metadata only, so it supplies no coverage or finding verdict. [Cloudflare security-audit](https://github.com/cloudflare/security-audit-skill) · [Claude-Red](https://github.com/SnailSploit/claude-red)

| Boundary | What the review checked | Evidence still needed outside the checkout |
| --- | --- | --- |
| Browser to authentication | Session digest and expiry, active-account check, credential revocation, recent authentication and recovery ownership. [Session queries](../../src/db/queries/sessions.ts) · [Account tests](../../tests/auth-security.test.ts) | Deployed password work factor, OAuth callbacks, SMS provider and operator account controls |
| Learner to files and storage | Origin and identity before upload admission, reservation before consuming bytes, owner/share and quarantine checks before range, ETag and R2 reads. [Upload handler](../../src/app/api/files/upload/route.ts) · [Download handler](../../src/app/api/files/%5Bid%5D/route.ts) · [Storage tests](../../tests/storage-accounting.integration.test.ts) | Effective bucket privacy, retained-object inventory and a matched D1/R2 restore rehearsal |
| Learner to grading and XP | Owned issued attempts, stored question revision and atomic commit of the verified score and ledger award. [Finalization](../../src/lib/assessment.ts) · [Assessment tests](../../tests/assessment-security.test.ts) | Hosted operational recovery and capacity. The separate practice-review queue is outside the score/XP transaction |
| App to Python runner | Separate origin, source and capability checks, disposable worker, input and execution watchdogs, constrained asset paths, and matching request observer in the browser fixture. [Bridge](../../src/lib/python-worker-bridge.ts) · [Runner headers](../../runner/src/worker.ts) · [Browser tests](../../tests/runner/isolation.spec.ts) | Effective production CSP and routing, browser-specific suspension and device memory pressure |
| Private pages to public cache | Per-response nonce, private personalized responses, explicit public curriculum fields and isolation of immutable assets. [Middleware](../../src/middleware.ts) · [Public projection](../../src/lib/public-curriculum.ts) · [Worker smoke checks](../../script/smoke-worker.mjs) | CDN cache/header overrides and staging responses on actual custom domains |
| Source to release | Dependency inventory, pinned editor and runtime assets, client answer-bank separation, Worker bundle checks and secret-scan policy. [CI workflow](../../.github/workflows/ci.yml) · [Scanner pins](../../script/security-tools.lock.json) | Current Linux source/history reports for this candidate and operator disposition of historical matches |

## Verification issues corrected

- **Runner browser fixture.** The earlier browser record used alternate ports. A hard-coded destination and a counter on another fixture could have produced a false pass. The updated test checks the actual runtime CSP, requires a synchronous browser request to finish with a network error, and checks that the destination received zero additional requests. Both observers use the same loopback app origin. [Browser fixture](../../runner/playwright.config.ts) · [Isolation spec](../../tests/runner/isolation.spec.ts)
- **Deployment instructions.** The checklist previously stopped at migration 0027, although the sign-in path writes session device fields introduced in 0035. It now points to the ordered migration plan through 0035, including the special handling of 0029. [Deployment checklist](../DEPLOYMENT_CHECKLIST.md) · [Migration order](../DATABASE_AND_MIGRATIONS.md#deploy-order-and-rollback)

## Release gates and ownership

1. **Release engineer.** Run the pinned Linux x86-64 Gitleaks and TruffleHog scans against current release source and full Git history. Preserve the redacted result from each command. CI makes the history step advisory, so inspect its own outcome. The historical report records 49 matches, including fixture values and an old seed fallback. The operator should confirm rotation separately. [CI secret job](../../.github/workflows/ci.yml) · [Credential rotation](../CREDENTIAL_ROTATION.md)
2. **Maintainer.** Require passing CI on the exact commit proposed for merge. Track the full-inventory advisories through their owning tools: CycloneDX/AJV for `fast-uri`, OpenNext for `glob` and `minimatch`, and Vitest/Vite+ for `terser`. Verify compatible updates against SBOM generation, the emitted Worker and tests. These packages were reported on the full-inventory query only. [Advisory IDs, versions and measured outcomes](../TESTING_EVIDENCE.md#2026-12-02-security-audit-verification-report)
3. **Cloudflare operator.** The Worker configuration selects 100,000 PBKDF2 iterations against a project target of 600,000. Measure the target on the deployed runtime under representative sign-in load before changing the work factor. Record effective app/runner origins, alias routing, D1/R2 bindings, cache policy, WAF, log redaction and OAuth/SMS settings. Attach evidence for backup restoration, alert delivery and revocation before production sign-off. [Worker configuration](../../wrangler.jsonc) · [Deployment acceptance](../DEPLOYMENT_CHECKLIST.md)
