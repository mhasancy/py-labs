# PyLabs

PyLabs is a Next.js 16 interactive Python course. This release targets Cloudflare Workers with native D1 (`DB`) and R2 (`BUCKET`) bindings while retaining SQLite and local-disk fallbacks for development.

## Runtime architecture

| Concern | Cloudflare production | Local development |
| --- | --- | --- |
| App | OpenNext Worker | Next.js dev server |
| Database | D1 binding `DB` | lazy `better-sqlite3` |
| Files | R2 binding `BUCKET` | `STORAGE_DIR` |
| Passwords | Web Crypto PBKDF2-SHA256 | Web Crypto PBKDF2-SHA256 |
| Legacy passwords | bcrypt verified lazily, then upgraded | same |

The application performs no schema DDL at boot. `migrations/` is the schema source of truth. The production Worker never needs D1 API tokens, R2 access keys, or an S3 SDK.

## Local setup

Requirements: Node 22, pnpm 11, and Python 3 for the optional content verifier.

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm db:migrate:local
ADMIN_EMAIL=mahadi.gphis@gmail.com ADMIN_PASSWORD='strongPass1@' pnpm seed
pnpm dev
```

`ADMIN_EMAIL` and `ADMIN_PASSWORD` are required by both seed commands; there is no built-in administrator or default password.

## Verification

```bash
pnpm typecheck
pnpm lint --max-warnings=0
pnpm test
pnpm build:cf
pnpm verify
```

The unit/integration suite covers fresh migrations, legacy SQLite normalization, D1 metadata behavior, native R2 operations, password dual verification, recovery controls, sharing, and quota controls.

## Cloudflare deployment

Follow [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md). In short: create D1/R2 resources, put the actual D1 UUID into `wrangler.jsonc`, apply migrations, import legacy data if needed, set application secrets with Wrangler, build, preview, then deploy.

The deployment script deliberately fails while `<D1_DATABASE_ID>` remains in `wrangler.jsonc`:

```bash
pnpm deploy:cf
```

## Existing SQLite data

The operator supplies the source database at run time; no production data is included in this repository or release.

```bash
pnpm import:sqlite -- /absolute/path/to/pyquest.db
pnpm exec wrangler d1 execute pyquest-db --remote --file .data-import/pyquest-d1-import.sql
```

The command copies the source first, checks integrity, adds legacy compatibility columns only to the copy, preserves IDs, and excludes sessions/one-time grants. See [docs/DATA_IMPORT.md](docs/DATA_IMPORT.md) for the full rehearsal and rollback procedure.

## Important security notes

- Rotate any Google OAuth secret, Cloudflare API token, or R2 key that appeared in an earlier archive. Rotation happens in the external provider consoles and cannot be completed by this code release.
- Store Google/SMS secrets with `wrangler secret put`; do not commit them.
- Uploaded HTML/SVG files are always downloaded as attachments to prevent stored XSS.
- `/api/online`, its heartbeat table, and the UI counter were removed; anonymous per-tab writes are not sent to D1.

See [docs/READINESS_REPORT.md](docs/READINESS_REPORT.md) and [MANIFEST.md](MANIFEST.md) for scope and evidence.
