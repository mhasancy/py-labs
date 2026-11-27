# Database integrity, bounded queries and migration implementation

Audit references: original report §2 **Database**, §6 **Performance/scale**, §9 **Deployment**, and §10 **Edtech/review/notifications**. The supplied audit is Markdown and has no stable page numbers. References below use those sections and the original source function names.

## Implemented changes

| Status | Complete file | Finding and resulting behavior |
|---|---|---|
| UPDATED | `src/db/client.ts` | The local `runAtomic` no longer awaits inside a shared SQLite transaction. Native synchronous write builders execute inside `sqlite.transaction`; concurrent requests cannot observe, commit or roll back another request's intermediate state. Initialization is single-flight. Production D1 context errors fail closed. |
| UPDATED | `src/db/client.ts` | `rawBatch` sends one atomic native D1 batch, or a synchronous local transaction; it never holds a DB transaction across R2/network work. Each raw statement has at most 100 bound parameters and a batch has at most 100 statements. |
| UPDATED | `src/db/client.ts` | `runWithDatabaseBinding(binding, operation)` uses AsyncLocalStorage for explicit cron bindings without a mutable isolate-global request environment. Native raw queries and atomic batches log sampled duration/row metrics; logs contain no SQL, parameters or exception messages. |
| NEW | `migrations/0011_database_scaling.sql` | `user_learning_stats` and `learning_quiz_best` are maintained by triggers in the same transaction as source changes. A one-time backfill replaces whole-history aggregation on dashboard/leaderboard/admin requests. Indexed deterministic rank includes users below position 1,000. |
| NEW | `src/db/learning-schema.ts` | Typed summary schema, generated XP and eligibility columns, and ranking index. `src/db/schema.ts` exports it. |
| UPDATED | `src/lib/queries.ts` | `markLessonViewed` validates a canonical lesson and uses conditional upserts. A plain view preserves completion; only the winning completion transition returns true. Explicit learner reset remains supported. |
| UPDATED | `src/lib/queries.ts` | Only `verified=1` issued quiz results contribute assessment XP/progress. Legacy client-score helpers reject calls; browser practice earns no mastery XP. Reading completion retains bounded 10 XP/lesson. Review statistics delegate to revision-validated server assessment data. |
| UPDATED | `src/lib/queries.ts` | Leaderboard is an indexed bounded summary query, administrator pages join per-user summaries, and rank counts indexed eligible summaries. Cross-isolate writes are visible without a five-minute stale cache. |
| UPDATED | `src/lib/queries.ts` | Unread counts include older notification pages. Read/dismiss writes require visibility. Notification creation returns `RETURNING id`. Version broadcasts and badge awards use conflict-safe inserts and report only newly inserted rows. |
| NEW | `script/prepare-notification-migration.sql` | Pre-0007 duplicate release markers are cleared on later rows, preserving every notification and every read/dismissal edge. The local migration runner applies this before 0007 automatically. |
| UPDATED | `script/import-sqlite.ts` | Legacy converter uses a consistent SQLite backup including WAL, includes notification/read/dismissal/leaderboard tables, emits no BEGIN/COMMIT wrappers, transforms untrusted historical marks and placeholder emails, and executes the exact SQL against a fresh target before writing it. Oversized D1 statements fail before export. |
| NEW | `script/backup-sqlite.ts` | Full local backup preserves every table/schema and verifies integrity. Hardened databases are rejected by the legacy converter to prevent loss of issuance/accounting ledgers. Native D1 export remains the complete hosted backup mechanism. |
| NEW | `migrations/rollback/0011_database_scaling.sql` | Explicit maintenance-only reversal of the summary/index migration; source assessment records remain intact. |

## Migration and breaking changes

1. Rotate/revoke exposed credentials as documented in `CREDENTIAL_ROTATION.md`. Export production D1 before any upgrade. A Worker rollback does not revert D1 or R2.
2. For an old database that has not applied migration 0007, run `script/prepare-notification-migration.sql` after 0004/0005 and before 0007. It preserves messages instead of deleting duplicate broadcasts. Local migration tooling does this automatically; on D1 use `wrangler d1 execute DB --remote --file script/prepare-notification-migration.sql` after confirming the notifications tables already exist.
3. Apply ordered migrations 0008 onward, including 0011, before serving the new application. Migration 0011 backfills summaries once. Measure that backfill on a staging copy before scheduling the production window.
4. Historical client-reported quiz scores remain historical evidence but no longer contribute verified XP or certificates. Browser exercise success is practice only. Valid reading XP remains. Tie order is now deterministic SQL `COLLATE NOCASE`, then user ID.
5. New generated XP weights are 10 per completed lesson, 5 per best verified correct answer per canonical target, and 15 once per perfect target. Changing weights requires a migration and matching updates to the shared XP contract. Practice badges are labeled practice and grant no mastery XP.
6. `ALLOW_LOCAL_DATABASE=true` is an explicit standalone Node production-mode escape hatch for local testing. Never configure it on the Cloudflare application. A missing production DB binding must cause failure.
7. `DB_LOG_SAMPLE_RATE` defaults to `0.05`; slow queries (250 ms or more) and failures are recorded regardless of sampling. Native Cloudflare traces cover D1 calls made through Drizzle as well. Do not write per-query metrics back to D1.
8. Prefer `INSERT/UPDATE/DELETE ... RETURNING` to prove ownership or CAS success when triggers are involved. D1 metadata may include side effects and is not proof of a particular row transition.
9. The locked Wrangler SQL splitter recognizes compound `CASE`/`END` tokens using whitespace. New migrations include explicit whitespace around those tokens. `tests/database-d1.integration.test.ts` uses Wrangler's actual splitter and workerd, so invalid migration grouping fails CI.

## Backups and legacy imports

- Complete local backup: `pnpm db:backup:local -- /private/source.db /private/new-backup.db`. The backup includes sessions, personal data and password hashes: restrict access and retention. The command never overwrites an existing file.
- Complete hosted backup: `pnpm exec wrangler d1 export DB --remote --output /private/d1-backup.sql`. Keep the export private and outside release packaging. Restore into a separately provisioned D1 and validate before switching bindings.
- Legacy pre-hardening migration: `pnpm import:sqlite -- /private/legacy.db --output /private/import.sql`; apply all migrations to an empty target before importing this data-only file. Sessions and recovery capabilities are excluded, all imported files are quarantined, and `baseline_verified=0` prevents storage writes until inventory/billing reconciliation. The converter rejects hardened schemas rather than silently dropping durable security/accounting data.
- An import validates against the exact target schema locally, including foreign keys and triggers. Repeat it on a separate hosted D1 before switching production. Large feedback rows must be minimized under the retention policy before export rather than truncated silently.

## Rollback

Keep new security boundaries active. Prefer a forward migration that rebuilds summaries from verified source rows. For a controlled 0011 reversal, stop application traffic, preserve a full DB export, run `migrations/rollback/0011_database_scaling.sql`, and deploy compatible secure code before reopening traffic. Do not run the current application without its summary tables and do not restore the vulnerable client-scored code. The generated aggregates are reproducible from canonical source tables. Other migrations have their own domain-specific rollback guidance.

## Verification

Run `pnpm test:integration` and `pnpm test:security`; the relevant complete test files are:

- `tests/database-atomicity.test.ts`: shared-connection isolation, rollback of trigger effects, bind budget, concurrent explicit binding isolation.
- `tests/database-scaling.test.ts`: concurrent first completion, forged old grades excluded, exact rank for 1,006 learners, index plan without a temporary sort, notification paging/membership/version races.
- `tests/database-d1.integration.test.ts`: all migrations parsed by the locked Wrangler and applied through native workerd D1; atomic rollback, completion CAS, verified issuance replay/immutability, ranking plan and storage erasure/outbox behavior.
- `tests/database-import.integration.test.ts`: uncheckpointed WAL import, preservation of notification states and leaderboard overrides, trust downgrades, and complete hardened-schema backup.
- Existing leaderboard, notification, and query-efficiency suites verify feature compatibility; query-efficiency now asserts immediate shared-summary freshness instead of stale isolate caching.

SQLite/workerd test results demonstrate semantics, not hosted capacity. A 10,000-learner launch still requires staging p95/p99 measurements, actual D1 rows-read/write costs, plan limits, and overload behavior. No read-replica routing is enabled implicitly; any later replica rollout must use D1 sessions/bookmarks for read-after-write consistency. No private responses are placed in a shared cache.
