> Historical pre-hardening report from September 2, 2026. Preserved for context only. Its counts, resource placeholders and deployment claims are not current acceptance evidence. Use the [v1.7 testing evidence](TESTING_EVIDENCE.md), [security summary](SECURITY_AUDIT_SUMMARY.md) and [deployment checklist](DEPLOYMENT_CHECKLIST.md).

# Production readiness report

Status: **code-ready; operator cutover inputs required**.

The repository is configured for OpenNext on Cloudflare Workers with native D1 and R2 bindings. Type checking, typed promise linting, integration tests, and the Worker build must all pass before the release archive is produced; final command evidence is recorded in `docs/VERIFICATION_REPORT.md`.

## Completed scope

- enabled `no-floating-promises` and `no-misused-promises`; converted the portable query layer and consumers to async
- removed database initialization side effects and moved schema ownership to ordered migrations
- resolved D1 from `env.DB` and R2 from `env.BUCKET`; removed secret-based adapters and direct S3 dependency
- added PBKDF2-SHA256 for all new credentials, with bcrypt verification and lazy upgrade
- removed online presence polling, API, component, and runtime table
- added source-safe SQLite import, admin pagination, route loading/error states, and expired-session messaging
- added Workers build/deploy scripts and CI

## Operator blockers before live traffic

1. Rotate any credentials exposed in earlier archives.
2. Create/select the real D1 database and R2 bucket.
3. Replace `<D1_DATABASE_ID>` in `wrangler.jsonc`.
4. Configure `ADMIN_EMAIL` and any Google/SMS values in Cloudflare.
5. Rehearse and run the operator-supplied SQLite/R2 data migration.
6. Run authenticated preview and live D1/R2 smoke tests.

These items require external account access or production data and are intentionally not fabricated by the release.
