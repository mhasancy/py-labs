# PyLabs / PyLabs — developer quick reference

@AGENTS.md

[AGENTS.md](AGENTS.md) owns the v1.7 architecture, security, database, privacy and release invariants. [README.md](README.md) contains setup and the current command sequence. Read the installed Next documentation before framework changes.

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

## Critical reminders

- Native D1/R2 bindings are mandatory in Workers. Never statically import the local SQLite addon into app runtime code or hold an asynchronous transaction open around R2.
- Database I/O queries live in `src/db/queries/` domain modules and must be awaited. Compatibility exports do not justify rebuilding a monolithic implementation.
- Session/permission/revocation, quota and assessment decisions remain primary. Request-scoped read sessions and bookmarks are display consistency tools, never authorization or a cross-user cache.
- New password hashes are versioned PBKDF2 with an actually validated work factor. Existing bcrypt/PBKDF2 hashes verify and upgrade through the controlled legacy path.
- Learner Python runs only in a separate-origin disposable browser worker with exact bridge validation and Stop/watchdogs. Browser checks do not earn verified mastery XP.
- Preserve immutable migrations, durable storage ledgers/outboxes, linked-feedback erasure and account-summary cascades. Never restore exposed sessions or erase consumed quota counters.
- Only public projected curriculum/static assets are publicly cached. Keep authenticated HTML, private files, mutations and errors private/no-store.
- Report executed results and their scope honestly. Automated coverage, local workerd or axe results do not prove hosted capacity, regional replication, alert delivery, legal compliance or assistive-technology usability.
