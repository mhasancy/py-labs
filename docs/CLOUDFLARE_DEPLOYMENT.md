# Cloudflare deployment runbook

## 1. Prerequisites

- Node 22 and pnpm 11
- a Cloudflare account authenticated with `pnpm exec wrangler login`
- a Worker name, D1 database, and R2 bucket chosen by the operator
- rotated Google/Cloudflare/R2 credentials if an earlier package exposed them

No D1 REST token or R2 access key is used by the application. Wrangler authentication is only for operator commands.

## 2. Create resources

The checked-in names are `pylabs`, `pyquest-db`, and `mahadi-labs`. Change them in `wrangler.jsonc` first if those are not the intended resources.

```bash
pnpm exec wrangler d1 create pyquest-db
pnpm exec wrangler r2 bucket create mahadi-labs
```

Copy the UUID returned by `d1 create` into `wrangler.jsonc` in place of `<D1_DATABASE_ID>`. Never substitute a guessed UUID.

## 3. Apply schema migrations

```bash
pnpm db:migrate:d1
pnpm exec wrangler d1 migrations list pyquest-db --remote
```

Migrations target a fresh D1 database. Do not point them at an unknown legacy schema. Existing SQLite deployments use the import procedure in `DATA_IMPORT.md`.

## 4. Import or seed

For existing data, complete the data-import rehearsal and remote import before accepting traffic.

For a new installation:

```bash
export CLOUDFLARE_D1_DATABASE_NAME=pyquest-db
export ADMIN_EMAIL=operator@example.com
export ADMIN_USERNAME=operator
export ADMIN_NAME='PyLabs Admin'
export ADMIN_PASSWORD='operator-supplied-strong-password'
pnpm seed:d1
```

Clear `ADMIN_PASSWORD` from shell history/environment afterward. The seed writes PBKDF2, never bcrypt.

## 5. Configure application values

Set `ADMIN_EMAIL` as a Worker variable or secret. Add optional integrations only when used:

```bash
pnpm exec wrangler secret put ADMIN_EMAIL
pnpm exec wrangler secret put GOOGLE_CLIENT_ID
pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
pnpm exec wrangler secret put SMS_API_TOKEN
```

Set non-secret `GOOGLE_REDIRECT_URI`, `SMS_API_URL`, and `NEXT_PUBLIC_APP_URL` through Wrangler configuration as appropriate for the real hostname. Do not invent the hostname during packaging.

## 6. Build, preview, deploy

```bash
pnpm typecheck
pnpm lint --max-warnings=0
pnpm test
pnpm preview:cf
pnpm deploy:cf
```

Before production cutover, smoke-test sign-in, a learner query/write, admin pagination, one R2 upload/download/delete, password change, expired-session redirect, and rollback access.

## 7. Rollback

- Keep the previous Worker deployment available in Cloudflare deployment history.
- Take a D1 export before import/cutover.
- Do not delete the source SQLite database or legacy object storage during the observation window.
- Roll back the Worker first if application checks fail. Data migrations in this package are additive except the deliberate removal of ephemeral `online_heartbeats`.
