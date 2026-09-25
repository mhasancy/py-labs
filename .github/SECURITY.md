# Security policy

## Supported versions

| Version | Supported |
|---|---|
| Current `production-hardening` branch (v1.9.x) | Yes |
| Older releases, source ZIPs and other branches | No |

Fixes land on `production-hardening`. Never roll back to the audited pre-hardening release; it is known to be vulnerable.

## Reporting a vulnerability

This repository is private. If you have access to it, report privately to the owner, [@mhasancy](https://github.com/mhasancy), directly; never in an issue, pull request or commit message. Anyone else uses the WhatsApp support channel on the site's Privacy page and says it is a security report. Do not describe the problem anywhere public.

GitHub's private vulnerability reporting button only exists on public repositories. If this repository is ever made public, enable it and make it the reporting channel.

Include what you can:

- the affected route, action, file or commit;
- steps to reproduce, ideally against a local setup from the [README](../README.md#local-setup);
- the impact you observed and what an attacker would need;
- whether any real learner data was exposed or touched.

Test against your own local setup. Do not run load, fuzzing or account-access tests against the hosted site, and do not access, change or keep other learners' data.

## What to expect

These are intentions, not a service-level agreement:

- an acknowledgement, and updates as the report is triaged;
- a fix through a normal pull request that passes CI;
- credit if you want it.

## Threat model summary

The binding rules are in [AGENTS.md](../AGENTS.md). This summary maps them to what they protect.

### Assets

- **Accounts and sessions:** password hashes, session bearers (stored only as digests), recovery codes and grants, linked Google identities.
- **Assessment integrity:** verified XP, quiz attempts and certificates, including public certificate verification.
- **Private files:** Cloud Drive objects in R2 and their share grants.
- **Learner personal data:** names, emails, phone numbers, progress, feedback text, screenshots and diagnostic telemetry.
- **Operator secrets:** Wrangler secrets for sessions, recovery, rate limiting, OAuth, SMS and cron/health tokens.

### Trust boundaries

- **Browser to app Worker.** Every Server Action and API input is untrusted. Authentication, revocation, file grants, quotas and assessment decisions run on the primary D1 database, never on a read session or cache.
- **App origin to runner origin.** Learner Python runs only in a disposable Worker inside a sandboxed iframe on a separate runner origin. Messages are checked for exact origin, source, run ID and a random capability token. No cookies, tokens or user records cross; the runner Worker has no D1 or R2 bindings.
- **Worker to storage.** D1 and R2 are reached only through native bindings. There are no R2 access keys, and a missing production binding fails closed.
- **Learner to operator.** Only the exact `ADMIN_EMAIL` identity is an administrator; stale admin roles are demoted. Destructive and recovery-enrollment operations require recent authentication.
- **Public to private responses.** Only fingerprinted static assets and projected curriculum metadata are publicly cached. Authenticated HTML, private files, mutations and errors are private and `no-store`.

### Main threats and where the mitigations are documented

| Threat | Mitigation | Documented in |
|---|---|---|
| Account takeover: credential stuffing, stolen sessions, recovery or OAuth-linking abuse | Versioned PBKDF2, digest-only `__Host-` cookies, idle expiry, distributed rate limits before expensive work, atomic recovery, no silent Google linking | [IMPLEMENTATION_AUTH.md](../docs/IMPLEMENTATION_AUTH.md), [CREDENTIAL_ROTATION.md](../docs/CREDENTIAL_ROTATION.md) |
| Forged scores, XP or certificates | Server-issued owned assessments, atomic one-time finalization, server-owned score and XP, hidden answer keys | [IMPLEMENTATION_ASSESSMENT.md](../docs/IMPLEMENTATION_ASSESSMENT.md); accepted residuals in the [audit tracker](../docs/audit/production-readiness-audit-2026-09-24.md) and [decision log](../docs/decision-log.md) |
| Learner Python reaching the app origin | Separate-origin sandboxed runner, exact bridge validation, parent and frame watchdogs | [IMPLEMENTATION_RUNNER.md](../docs/IMPLEMENTATION_RUNNER.md) |
| Script injection in the app origin | Per-response CSP nonce, no production `unsafe-eval` or `unsafe-inline` scripts | [SECURITY_AUDIT_SUMMARY.md §5](../docs/SECURITY_AUDIT_SUMMARY.md#5-csp-security-headers-cors-and-validation) |
| Private file disclosure or active content from uploads | Authorization before R2, attachment with `nosniff` and `no-store`, atomic quota reservation. There is no malware scanning. | [IMPLEMENTATION_STORAGE.md](../docs/IMPLEMENTATION_STORAGE.md), [UPLOAD_FORMATS_UPDATE.md](../docs/UPLOAD_FORMATS_UPDATE.md) |
| Personalized data leaking through caches | Public caching limited to static assets and projected curriculum | [CACHING_STRATEGY.md](../docs/CACHING_STRATEGY.md) |
| Personal data in logs, or kept too long | Field-allowlisted logs, bounded retention jobs, self-service erasure | [OBSERVABILITY_RUNBOOK.md](../docs/OBSERVABILITY_RUNBOOK.md), [DATA_RETENTION.md](../docs/DATA_RETENTION.md), [PRIVACY_IMPACT_ASSESSMENT.md](../docs/PRIVACY_IMPACT_ASSESSMENT.md) |
| Secrets or personal data committed or shipped | Pinned secret scanners over the tree and full history, allowlisted release packaging | [DEPENDENCY_MANAGEMENT.md](../docs/DEPENDENCY_MANAGEMENT.md), [CREDENTIAL_ROTATION.md](../docs/CREDENTIAL_ROTATION.md) |
| Supply-chain compromise | Lockfile installs, dependency audit, SBOMs, SHA-pinned CI actions, hash-verified Pyodide and CodeMirror assets | [DEPENDENCY_MANAGEMENT.md](../docs/DEPENDENCY_MANAGEMENT.md), [THIRD_PARTY_EDITOR_ASSETS.md](../docs/THIRD_PARTY_EDITOR_ASSETS.md) |
| Abuse that exhausts D1, R2 or SMS budgets | Distributed per-account, per-IP and global budgets; storage caps. Edge WAF and bot rules are still required. | [IMPLEMENTATION_AUTH.md](../docs/IMPLEMENTATION_AUTH.md), [IMPLEMENTATION_STORAGE.md](../docs/IMPLEMENTATION_STORAGE.md) |

## Hardening checklist

Source controls are in place; these operator steps are not. Record each result in the [deployment checklist](../docs/DEPLOYMENT_CHECKLIST.md), which holds the complete acceptance list.

- [ ] Merge into `production-hardening` only through a pull request whose CI `verify` and `secrets` checks are green. GitHub Free does not enforce branch protection on private repositories, so this is a working rule, not a setting; enable a protection rule if the repository moves to a paid plan or becomes public.
- [ ] Finish the F001 history purge: collaborators re-clone, and GitHub Support purges cached pull-request refs ([audit tracker](../docs/audit/production-readiness-audit-2026-09-24.md)).
- [ ] Triage the 49 historical secret-scan findings recorded in [TESTING_EVIDENCE.md](../docs/TESTING_EVIDENCE.md), including confirming the production admin password is not the old seed default, then make the CI history scan blocking again (remove its `continue-on-error`).
- [ ] Run the hosted PBKDF2 probe and record it (F009, [decision D-15](../docs/decision-log.md)).
- [ ] Apply migrations 0026 and 0027 to production D1. 0026 irreversibly drops the `backup_*` tables; export them first only if an archive is wanted.
- [ ] Run the read-only certificate review in the audit tracker after the release carrying the F003 fix.
- [ ] Verify that credentials exposed in the original archive were rotated and hosted sessions revoked; follow [CREDENTIAL_ROTATION.md](../docs/CREDENTIAL_ROTATION.md) for anything missing.
- [ ] Configure edge WAF and bot rules, external monitoring with tested alert delivery, and rehearsed rollback and D1/R2 restore ([deployment checklist](../docs/DEPLOYMENT_CHECKLIST.md)).
