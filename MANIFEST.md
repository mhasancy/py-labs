# Release manifest

## Production runtime

- `src/db/client.ts` — per-request D1 binding resolution and lazy local SQLite fallback
- `src/db/schema.ts` — Drizzle schema definitions only; no runtime DDL
- `src/lib/queries.ts` — async portable query layer
- `src/lib/storage.ts` — native R2 `BUCKET` binding plus local fallback
- `src/lib/password.ts` — PBKDF2-SHA256 and legacy bcrypt dual verification
- `src/lib/session.ts` — Worker-safe Web Crypto session tokens
- `migrations/` — ordered D1 schema/data migrations
- `wrangler.jsonc`, `open-next.config.ts` — OpenNext Workers configuration

## Operator tooling

- `script/migrations.ts`, `script/migrate-local.ts`
- `script/import-sqlite.ts`, `script/sqlite-import-core.ts`
- `script/seed.ts`, `script/seed-d1.ts`
- `script/verify-readiness.mjs`, `script/deploy-preflight.mjs`

## UX and operations

- app/global error boundaries
- loading skeletons for dashboard, admin, drive, and review
- expired-session notice and safe return path
- server-side admin search/pagination
- `.github/workflows/ci.yml`
- deployment and import runbooks in `docs/`

## Intentionally absent

- production databases, generated import SQL, uploaded objects, and secrets
- `/api/online`, online counter, and `online_heartbeats` runtime schema
- D1 REST adapters, S3 credentials, and direct `@aws-sdk/client-s3` dependency
- build output, dependency directories, local SQLite/WAL files, test reports
