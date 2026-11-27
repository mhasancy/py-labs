# D1 read replication and consistency

Addresses original audit §2 recommendation 7 and P2-2. The source audit is Markdown without stable page numbers; section references identify the finding.

Production uses the existing `DB` binding for `mahadi-labs` (`89c6fa92-74bb-4e36-97c9-0250ce24f84f`). Staging uses its separate `mahadi-labs-staging` resource. A second independently created `DB_READ` database would not be a replica. Enable replication on the existing database in Cloudflare D1 Settings; no new database, migration, replica binding or invented Wrangler `readonly` field is required. Cloudflare's [read replication guide](https://developers.cloudflare.com/d1/best-practices/read-replication/) describes that control-plane setting and the native Sessions API.

## Query routing

| Path | Handle | Reason |
| --- | --- | --- |
| Session lookup, account status, recovery, administrator checks | `getDb`, `rawGet`, `rawAll` | Every query goes through the always-primary D1 binding. A prior valid session bookmark cannot make a later revocation check safe on a stale replica. |
| File ownership/shares, storage admission, certificate validity/issuance, leaderboard/rank identity visibility | Primary helpers | Security and capacity decisions need current authority; no replica authorization cache is introduced. |
| Mutations and conditional batches | `getDb`, `rawRun`, `rawBatch`, `runAtomic` | Primary execution and existing atomic admission/CAS guarantees remain intact. |
| Explicit learning/analytics display summaries | `getReadDb`, `rawReadGet`, `rawReadAll` | A request-owned native D1 session can use read replicas with sequential consistency. |
| Scripts or callers without a request scope | Primary helpers, including read-helper fallback | A global or reused session is never created to obtain read distribution. |

`src/db/database-session.ts` contains `DatabaseSession` and `createDatabaseSession`. The class exposes a primary write/authorization handle and a separate read handle. A completed primary operation invalidates the read cursor. Its next display read starts with `first-primary`; subsequent reads share the resulting native bookmark. This also covers writes through an already acquired Drizzle handle and native batch operations. Display Drizzle handles resolve their native session when executing, so retained builders cannot bypass the barrier. Native read-session handles remain private. A write that completes during bookmark generation causes that optional hint to be withheld.

`custom-worker.mjs` wraps each incoming request and scheduled job using `runInDatabaseRequest`. The shared `AsyncLocalStorage` container bridges separately bundled OpenNext entrypoint and application modules; its binding/session value exists only inside that request. Server Components and Server Actions therefore have the same scope as API routes. Concurrent users never share a bookmark, query handle or binding context. Cheap public liveness and curriculum responses remain possible without resolving D1.

Private API responses may return `X-D1-Bookmark`. A client can send that opaque value on its next private request using the same header. Bookmarks are bounded to 1,024 printable ASCII characters and are never authentication credentials. Missing bookmarks start an unconstrained display session; authentication is still primary. Public cached curriculum responses ignore bookmark headers and never emit request-specific hints. See the native [D1 database API](https://developers.cloudflare.com/d1/worker-api/d1-database/) for bookmark semantics.

There is no five-second freshness claim. A timer cannot establish that a replica has caught up. Native bookmarks and primary barriers are the consistency mechanism. No schema/data migration is introduced by this adapter change.

## Rollout and measurement

1. Deploy to staging with replication disabled and run `pnpm test:worker`, the authenticated browser journeys, and `pnpm exec vitest run tests/d1-sessions.test.ts`.
2. Enable read replication for the staging D1 database. Verify sign-out/revocation, share revocation, quota admission and write → dashboard journeys while requests originate from multiple regions.
3. Inspect sampled `database.query` fields `servedByPrimary`, `servedByRegion`, `rowsRead`, `rowsWritten` and `durationMs`, plus D1's account metrics. Native local workerd omits regional routing metadata. SQL text, parameters and bookmarks are not logged.
4. Compare p50/p95 dynamic-read latency, rows read per journey, primary fraction and errors against the same release with replication disabled. D1 does not expose a trustworthy numeric replica-lag value through this wrapper; do not infer lag milliseconds from request latency. Detect consistency violations with synthetic write/read sequence checks.
5. If the staging acceptance gate fails, retain primary helpers or disable replication in D1 Settings. The Sessions API remains usable when replication is disabled; keep bookmarks and authorization invariants intact.

Local native D1 tests prove adapter behavior, transaction compatibility and context isolation. They do not prove regional replication behavior or 10,000-user capacity. Record hosted results in the deployment evidence.
