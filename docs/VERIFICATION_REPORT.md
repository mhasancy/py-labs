> Historical pre-hardening report from September 2, 2026. Preserved for context only. Its counts, resource placeholders and deployment claims are not current acceptance evidence. Use the [v1.7 testing evidence](TESTING_EVIDENCE.md), [security summary](SECURITY_AUDIT_SUMMARY.md) and [deployment checklist](DEPLOYMENT_CHECKLIST.md).

# Verification report

Date: 2026-09-02 UTC

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript | PASS | `pnpm typecheck` returned 0 |
| Promise-safety lint | PASS | `pnpm lint --max-warnings=0` returned 0; no errors or warnings |
| Unit/integration tests | PASS | 16 files, 88 tests |
| Fresh migration | PASS | exact three migration files applied in test suite |
| Legacy import normalization | PASS | legacy schema tests passed; CLI rehearsal exported one fixture user and excluded its session |
| Password migration | PASS | PBKDF2 salt/verify, malformed input, bcrypt dual verify, and upgrade detection tests passed |
| Native R2 interface | PASS | local lifecycle and mocked native `BUCKET` lifecycle passed |
| OpenNext Worker build | PASS | Next 16.3.3 / OpenNext 1.20.5 generated `.open-next/worker.js` from a clean output directory |
| Worker bundle scan | PASS | 1,528 generated files scanned; no native addon, copied `better-sqlite3`, direct S3 client, or R2 credential path |
| Wrangler dry run | PASS | upload compiled; bindings resolved as `DB`, `BUCKET`, and `ASSETS`; no deployment performed |
| Browser E2E | NOT RUN | browser/network launch approval was unavailable in the packaging environment |
| Live D1/R2 smoke test | OPERATOR REQUIRED | real account, bindings, data, and hostname were deliberately not invented or accessed |

## Release interpretation

The source and Worker bundle are code-ready. Production traffic remains gated on the operator steps in `READINESS_REPORT.md`: credential rotation, real D1 UUID, resource provisioning, data rehearsal/import, Cloudflare values/secrets, and authenticated live smoke tests.

The checked-in `<D1_DATABASE_ID>` is intentional. `pnpm deploy:cf` fails in `deploy-preflight.mjs` until the operator replaces it.
