> Historical v1.7.1 snapshot, preserved for context only. Its query costs and fixtures predate migrations 0018–0027 and later query changes, and it is not a current quota measurement. Use [DATABASE_PERFORMANCE.md](DATABASE_PERFORMANCE.md), [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) and hosted D1 Row Metrics for present decisions.

# D1 read-quota status — v1.7.1

The major v1.5 history scans have been replaced, and this update repairs additional repeated reads. That substantially lowers the cost of the measured queries. It does **not** establish that every workload with 15 active learners stays under the free allowance. No live Cloudflare account metrics were available to this implementation session.

Cloudflare's Workers Free allowance is **5,000,000 D1 rows read and 100,000 rows written per day**, resetting at 00:00 UTC. A row read means a row scanned, not a query, page view, active user or returned record. Replicas distribute work but their reads still count. When a free daily limit is exhausted, D1 queries fail until reset or a plan change. Source: [Cloudflare D1 pricing and accounting](https://developers.cloudflare.com/d1/platform/pricing/) (checked 2026-09-08).

## Why a few active learners could exhaust the old allowance

The uploaded v1.5 code calculates navigation/progress XP from attempt history and aggregates population history for leaderboard/admin results. One query can scan thousands of rows even though the page displays a small number of learners. A cache inside one Worker isolate does not guarantee a shared cache hit across isolates or after restarts.

For illustration, the larger local fixture below makes an uncached old leaderboard query read 225,403 rows. **23 such queries alone would exceed five million rows.** This explains how the reported pattern is possible; it is not a reconstruction of the operator's actual database or traffic.

## Native local D1 measurements

Command: `pnpm benchmark:d1:reads`. It creates disposable local databases through Wrangler's pinned Miniflare/workerd and records actual `D1Result.meta.rows_read` and `rows_written`. It never connects to a remote database or imports real accounts.

Both fixtures have **15 synthetic learners**, ten practice/quiz targets per learner and 30 calendar days of attempt history. The larger fixture contains 150,000 learning attempts (75,000 practice and 75,000 quiz), a separate 75,000-row playground history and 15,000 notifications. The smaller fixture contains one tenth those counts. Read measurements exclude fixture creation, migrations and EXPLAIN statements; those operations have separate costs.

| Selected operation | Before: rows read | Current: rows read | Comparison |
| --- | ---: | ---: | --- |
| Leaderboard, 15,000 learning attempts | 22,903 | 15 | v1.5 SQL versus v1.7 summary SQL |
| Leaderboard, 150,000 learning attempts | 225,403 | 15 | v1.5 SQL versus v1.7 summary SQL |
| One learner's practice summary, larger fixture | 10,001 | 11 | Attempt grouping versus summary rows |
| One learner's quiz summary, larger fixture | 5,001 | 11 | Attempt grouping versus best-result summary |
| One learner's 30-day streak, larger fixture | 20,005 | 62 | Attempt history versus indexed activity days |
| Playground run total, larger fixture | 5,001 | 1 | v1.7 history count versus new v1.7.1 counter |
| Notification preview, larger fixture | 13,502 | 94 | v1.7 merged-history sort versus new bounded branch merge |
| Recent verified quiz results, plus 15,000 newer unverified attempts | 1,010 | 10 | New partial verified-result index |
| Expired unfinished assessment selection, with 75,000 finalized attempts | 69,992 | 2 | New partial unfinished-attempt index; this fixture has no unfinished attempts to delete |

The old v1.5 SQL runs against the **current indexed schema**, giving the old query the benefit of newer indexes. This is a conservative query-shape comparison, not a complete historical deployment replay. Each selected query runs three times. The script also verifies matching result digests for the notification feed, playground count and index-only comparisons.

`docs/evidence/d1-row-reads.json` includes the actual metadata, selected SQL, synthetic parameters, plans, repetitions, versions and limitations. The fixture SQL is in `script/fixtures/d1-read-queries.json`. No timing measurement is substituted for row counts.

## What changed in v1.7.1

- Migration **0016_read_budget.sql** maintains `user_learning_stats.playground_runs` transactionally, with one initial backfill. Achievements and the account display read this counter instead of repeatedly counting every past playground run.
- An index on verified quizzes skips unverified historical attempts when listing recent results.
- An index on unfinished issued assessments skips finalized history during scheduled expiry cleanup.
- Notification previews fetch the newest visible broadcast and targeted candidates independently, merge at most twice the requested preview size, and look up read receipts only for the final page. The exact unread badge remains separate.
- Authentication, ownership, immediate revocation, canonical XP, exact unread counts and existing moderation remain enforced. No cross-user authorization cache or long-lived private-page cache is introduced.

## Remaining costs and limits

**The exact unread badge remains dependent on visible notification history.** In the 15,000-notification stress fixture its existing exact count reads **9,002 rows**. At that particular cost, 556 badge queries alone exceed five million rows. This is a deliberately large history fixture, not a claim that the operator has 15,000 notifications. The optimized preview is not a universal fixed read budget either: a long dismissed history can require scanning older candidates.

Exact rank still depends on the number of eligible enrolled learners, even if only 15 are currently active. Streak cost grows with the consecutive-day chain, not attempt count. Administration searches, file totals and scheduled summaries have their own row costs. No periodic notification polling was found; its client refresh is event-driven.

Writes also read and update records and indexes. Native local direct-SQL probes measured:

| One direct mutation | Rows read | Rows written |
| --- | ---: | ---: |
| Record a playground activity | 9 | 6 |
| Insert practice completion | 9 | 10 |
| Insert a verified quiz result | 21 | 16 |

These include the native index/trigger work for that statement but exclude authentication, rate admission, achievements and other Server Action statements. They are **not complete journey costs**. New summary rows trade a small amount of write work for cheaper repeated reads.

Consequently, there is no defensible universal '15 users/day cost' or free-tier 10,000-user capacity claim. The full request mix and accumulated history must be measured. Public liveness and the public cached curriculum do not query D1; authenticated navigation and recorded learning actions do. Python initialization/execution itself happens in the browser; recording a signed-in learning/playground event can still write D1.

## Check the actual deployed status

1. Verify migration 0016 and all earlier migrations were applied to the **same DB binding used by the deployed app**. Deploying code without the migration is insufficient. Rehearse and budget migration row reads/writes on existing history.
2. In Cloudflare, open **D1 → the application's database → Metrics → Row Metrics**. Record reads/writes for a quiet period and a representative class period, plus the daily totals. Check other databases and tools contributing to account usage.
3. Compare navigation, dashboard, learning submissions, notifications and scheduled maintenance separately. Observe a normal lesson session with the browser Network panel to catch unexpected refresh/retry loops.
4. For SQL samples, use the existing query metadata and the benchmark's named query shapes. Existing `database.query` logs are sampled and cover raw query helpers; they are not a complete billing ledger. Do not run duplicate production queries merely to count them, and do not log SQL bind values, tokens or learner content.
5. If the remaining large unread-history or enrolled-population costs dominate, address that measured workload explicitly. Do not silently delete notifications, weaken authorization or cap an exact unread count to make the figures appear smaller.

Native hosted metrics are authoritative for the operator's current quota. The local report is reproducible engineering evidence, not a guarantee of hosted billing, latency, read-replica placement or concurrent-user capacity.
