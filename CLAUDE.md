# PyLabs / PyLabs — developer quick reference

@AGENTS.md

[AGENTS.md](AGENTS.md) owns the v1.9 architecture, security, database, privacy and release invariants. [README.md](README.md) contains setup and the current command sequence. Read the installed Next documentation before framework changes.

## Commands

| Purpose | Command |
|---|---|
| Development / content | `pnpm dev`, `pnpm content`, independent `pnpm runner:dev` |
| Type/lint/behavior | `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test` |
| Security and integration | `pnpm test:security`, `pnpm test:integration`, `pnpm verify` |
| Coverage and API contracts | `pnpm test:coverage:check`, `pnpm docs:validate` |
| Browser accessibility and isolation | `pnpm test:a11y`, `pnpm test:runner` |
| Actual Worker boundaries | `pnpm build:cf`, `pnpm verify:bundle`, `pnpm analyze:bundle`, `pnpm test:worker` |
| SQL measurements | `pnpm benchmark:database` |
| Supply chain and packaging | `pnpm audit:deps`, `pnpm sbom:generate`, `pnpm scan:secrets`, `pnpm release` |

## Architecture quick reference

- **Two origins, hard boundary.** The Next.js app (D1/R2/session cookies, auth, everything server-owned) and the Python runner Worker (`runner/`, deployed separately) never share code, credentials, or bindings. The runner only receives bounded code/stdin/run params over postMessage and returns output; it has no D1/R2 access. Never import app server code into `runner/`.
- **Database domains live in `src/db/queries/`** — one file per bounded context: `users`, `auth`, `sessions`, `learning`, `analytics`, `files`, `notifications`, `certificates`, `admin`, `user-record`, `shared`. A new query belongs in the domain that owns that data, not a new top-level file. `index.ts` is a compatibility re-export barrel — internal domains must not import through it (avoids cycles). `src/lib/queries.ts` / `src/db/queries.ts` are legacy re-export shims for old callers; don't add real logic there.
- **One driver boundary:** `src/db/client.ts` is the only place that touches D1/SQLite directly (`getDb`, `rawGet`, `rawAll`, `rawRun`, atomic/batch helpers). Domain modules call these, never `env.DB` directly.
- **Primary vs read-session split:** `getDb`/`rawGet`/`rawRun` are the primary, authoritative path — use for anything touching auth, sessions, quotas, file grants, XP/certificate awards, or leaderboard eligibility. `getReadDb`/`rawReadGet`/`rawReadAll` use request-scoped D1 Sessions and exist only for display-consistency reads (e.g. a progress DTO, recent-history list) where slightly-stale data is acceptable — never for a decision that grants access or credit.
- **Server Actions** live in `src/app/actions/` (one module per area: admin, auth, feedback, files, learn, notifications, playground, timer, …) and `src/actions/quiz-submit.ts`; they call into `src/db/queries/*`, not raw SQL (a few admin/auth actions still do — known debt in `docs/ARCHITECTURE.md`).
- Curriculum content pipeline: `pnpm content` runs `script/content.mjs` (also runs automatically via `predev`/`prebuild`) to regenerate lesson/curriculum JSON consumed by the app — re-run it after editing source curriculum files.

## Common tasks — where things go

| Task | Location |
|---|---|
| New DB migration | `migrations/00XX_name.sql` — next sequence number after the highest existing (check `migrations/` for the current max); migrations are immutable once applied, never edit a past one |
| New/changed query | `src/db/queries/<owning-domain>.ts` (see domain table in `docs/ARCHITECTURE.md`) |
| New API route | `src/app/api/<path>/route.ts` |
| New Server Action | the owning module in `src/app/actions/` (or `src/actions/`) |
| Runner/Python sandbox change | `runner/` — remember it cannot import app code or hold app credentials |
| Cloudflare env/bindings | `cloudflare-env.d.ts` (regenerate via `pnpm cf:types`, never hand-edit) |

## Testing

- `pnpm test` runs the full Vitest suite; scope to one file with `pnpm test <path-or-pattern>` (e.g. `pnpm test tests/db/queries/users.test.ts`) or by name with `pnpm test -t "<test name>"`.
- `pnpm test:security` and `pnpm test:integration` run named, curated file lists (see `package.json` scripts) — not directory globs — so a new security/integration test file must be added to the script string to be included in CI gates.
- Database tests run against real migrated SQLite (`tests/db/queries/`), not mocks — follow that pattern for new query tests.
- Coverage gate (`pnpm test:coverage:check`) covers `src/lib`, db, actions, API routes and jobs: 70% lines/functions/statements, 60% branches, 95% for every metric in the password module. Don't lower thresholds or exclude files to pass.

## Critical reminders

- Native D1/R2 bindings are mandatory in Workers. Never statically import the local SQLite addon into app runtime code or hold an asynchronous transaction open around R2.
- Database I/O queries live in `src/db/queries/` domain modules and must be awaited. Compatibility exports do not justify rebuilding a monolithic implementation.
- Session/permission/revocation, quota and assessment decisions remain primary. Request-scoped read sessions and bookmarks are display consistency tools, never authorization or a cross-user cache.
- New password hashes are versioned PBKDF2 with an actually validated work factor. Existing bcrypt/PBKDF2 hashes verify and upgrade through the controlled legacy path.
- Learner Python runs only in a separate-origin disposable browser worker with exact bridge validation and Stop/watchdogs. Browser checks do not earn verified mastery XP.
- Preserve immutable migrations, durable storage ledgers/outboxes, linked-feedback erasure and account-summary cascades. Never restore exposed sessions or erase consumed quota counters.
- Only public projected curriculum/static assets are publicly cached. Keep authenticated HTML, private files, mutations and errors private/no-store.
- Report executed results and their scope honestly. Automated coverage, local workerd or axe results do not prove hosted capacity, regional replication, alert delivery, legal compliance or assistive-technology usability.
- Every session that changes files adds an entry to `docs/AGENT_LOG.md` (template inside) in the same change; results still go only to `docs/TESTING_EVIDENCE.md`.
