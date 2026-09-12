# Architecture

The production application uses Next.js on OpenNext/Cloudflare Workers, one native D1 `DB` binding, native R2 `BUCKET`, and an independent Python runner Worker. Read [AGENTS.md](../AGENTS.md) for mandatory invariants and [the deployment checklist](DEPLOYMENT_CHECKLIST.md) for measured acceptance gates. P2 extends the v1.6 security design; it does not replace its authorization, scoring, storage or isolation boundaries.

## Server data domains

Application pages, actions and routes import the smallest relevant module. The complete query implementations live in `src/db/queries/`; they are not wrappers around a hidden monolith.

| Module | Ownership | Consistency and authorization |
| --- | --- | --- |
| `users.ts` | Identity/profile updates, username rules, active state, daily goal, account deletion | Primary. Roles remain limited to `ADMIN_EMAIL`. Deactivation revokes sessions. |
| `auth.ts` | Recovery codes, phone verification, security questions, administrator recovery, explicit OAuth linking | Primary. Conditional writes and existing one-use proof checks remain intact. Re-exports session operations. |
| `sessions.ts` | Hashed bearer lookup, creation, revocation, expiry | Primary-only leaf. No replica may authorize a revoked or inactive account. |
| `learning.ts` | Lesson transitions, activity, notes, bookmarks, review compatibility and achievements | Primary. Browser exercise results remain practice; retired client score APIs reject calls. |
| `analytics.ts` | Progress DTO, canonical XP, streak, daily goal, heatmap, rank, recent quiz display | Achievement inputs and leaderboard names/eligibility/rank stay primary. Owner-scoped display histories may use the request's D1 session; no cached result authorizes an award. |
| `files.ts` | Metadata, explicit share grants, read authorization, quota displays | Primary. Reservation accounting and durable object operations remain in the storage subsystem. |
| `notifications.ts` | Public/targeted feed, receipts, total unread, publication and administrator listing | Primary for recipient visibility and receipt mutation. Feeds order by timestamp and ID to resolve ties. |
| `certificates.ts` | Immutable issuance, prerequisite recheck, public verification | Primary. SQL rechecks eligibility when inserting; random IDs and hashes are unchanged. |
| `admin.ts` | Paginated users, summary overview, visibility override, shared-file views, feedback | Primary. Routes/actions enforce administrator and recent-authentication requirements before calling these functions. |
| `user-record.ts` | Minimal identity lookup shared by users and sessions | Primary-only leaf prevents the users/session import cycle. |
| `shared.ts` | Time constants | No database, network or application state. |
| `index.ts` | Re-exports public domain APIs | Compatibility imports only; internal domains never import the barrel. |

`src/lib/queries.ts` and `src/db/queries.ts` retain the original query API through re-exports. `src/lib/certificates.ts` retains its former certificate API in the same way. These compatibility files contain no alternate SQL or duplicated implementation. Existing callers can migrate incrementally:

```typescript
import { getUserById } from "@/db/queries/users";
import { recentQuizAttempts } from "@/db/queries/analytics";
import { canDownloadFile } from "@/db/queries/files";
```

Keep query methods asynchronous. `toAuthUser` is a synchronous DTO conversion and `invalidateLeaderboardCache` is a retained synchronous no-op because triggers update the canonical shared summary. Neither performs I/O. A type-only UI import must use `import type`; browser components must never import executable data-domain code.

## Database boundary and read sessions

`src/db/client.ts` is the sole adapter for native D1 and explicitly enabled local SQLite. It owns driver normalization, bounded batches, local synchronous transactions and binding resolution. Domains do not open connections or issue schema changes.

`getDb`, `rawGet`, `rawAll`, `rawRun` and atomic helpers remain primary paths. `getReadDb`, `rawReadGet` and `rawReadAll` are explicit display-read paths using the request-scoped D1 Sessions API. They must not be used for passwords, recovery proofs, account/session status, file/share permissions, retained-byte budgets, certificate issuance or public leaderboard names/eligibility. Leaderboard and rank queries use the indexed primary summary so exclusion and erasure are effective immediately. The D1 primary binding owns read replication; a second `DB_READ` database is not a replica. See [D1 read replicas](D1_READ_REPLICAS.md) for bookmarks and post-write consistency.

The canonical XP authority remains `user_learning_stats` and `learning_quiz_best`, maintained by transactional triggers. P2's `user_learning_totals` view composes that authority with practice summaries. `learning_exercise_summary` and `user_daily_activity` replace grouped lifetime attempt scans for progress and calendar displays. Summary jobs maintain reporting snapshots; they cannot independently grant XP or certificate eligibility. See [performance improvements](PERFORMANCE_IMPROVEMENTS.md) for measured query costs and the new migration order.

## Browser and execution boundary

The app sends only bounded code, stdin, live answers and execution parameters to the separate runner. Visits do not initialize Python. After Run, the trusted iframe may quietly prepare one unused interpreter; every independent Run consumes a fresh disposable Worker. v1.7.3 probes actual JSPI/Pyodide suspension and resumes the same execution across input calls without source replay. Explicit input-before-Run mode supports batch stdin. Protocol v3 validates exact origin/source, session/capability, run and current prompt identities.

Outside-thread watchdogs bound active elapsed execution to five seconds, each input wait to 120 seconds and total lifetime to 300 seconds, with waiting responsiveness checks. A brief hidden interval may preserve an existing run within its deadlines; final unmount/pagehide stop it and reset activation. Quiet preparation leaves Finished status intact. The runner has no app credentials and serves unchanged pinned stdlib bytes through an inline extensionless resource. One started Playground run submits one activity event; answers submit none. Browser results never prove mastery. See [the runner runbook](IMPLEMENTATION_RUNNER.md) and [v1.7.3 upgrade notes](V1_7_3_UPDATE.md).

The app keeps nonce CSP and private/no-store responses for authenticated state. Public versioned curriculum payloads and immutable assets have separate explicit cache policies. Public caching must not include cookies, personalized HTML, exercise answer keys, file contents or authorization decisions. See [caching strategy](CACHING_STRATEGY.md).

## Storage and erasure

Storage mutations reserve before consuming a stream or making a PUT. Immutable object keys, optimistic version checks, permanent operation counters and an outbox prevent deletion from refunding history or losing failed cleanup work. File authorization occurs before R2, range or conditional handling. Account erasure queues object cleanup while ownership is still available and then relies on migrations' cleanup/cascade rules. See [data retention](DATA_RETENTION.md) and [storage implementation](IMPLEMENTATION_STORAGE.md).

## Change and regression gates

Every new data method belongs in a domain and uses the single driver boundary. Avoid domain cycles and barrel imports inside the query directory. Authorization belongs at the action/route boundary and must also be present in relevant conditional SQL when a race could invalidate an earlier check. React request caching is a rendering optimization, never an authorization store or cross-request cache.

`tests/db/queries/` exercises real migrations and SQLite behavior, original export compatibility, dependency cycles, primary-only authority paths, role assignment, recovery replay, explicit sharing, summary semantics and notification ordering. Existing assessment, native D1, storage and security tests remain mandatory. Structural readiness checks count actual async implementations across domain files instead of expecting the old monolith. A split by itself is a maintainability change; neither line-count reduction nor local tests prove 10,000 concurrent users.
