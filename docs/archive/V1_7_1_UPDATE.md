# v1.7.1 update — faster Python startup and lower D1 reads

Date: 2026-09-08. This update retains the P0/P1 security controls and v1.7 P2 implementation, prepares Python before Run, streams output, and fixes additional database read costs. All **56 requested upload extensions** remain enabled. It does not provide hosted Cloudflare usage or 10,000-concurrent-learner capacity evidence.

## Python behavior

The engine remains pinned **Pyodide 314.0.5 / Python 3.14 compiled to WebAssembly**, running in the browser on an independent runner origin. It has not been replaced by server execution or a slower Python language engine.

Previously, each Run paid the interpreter initialization cost after the click. A visible mounted editor now requests preparation of one unused interpreter in advance. The trusted runner iframe can persist between runs, while its learner Worker/interpreter is used exactly once and then terminated. A shared page coordinator prevents each mounted editor from creating its own interpreter pool. After a completed run, background preparation can replenish the unused slot after a short delay.

stdout and stderr arrive as bounded text chunks during execution. Protocol v2 checks the exact sender/source origin, coordinator session, capability token, run identity, sequence and UTF-8 chunk limits. The stream admits at most 512 chunks of at most 4 KiB each and a combined 120 KiB stream budget; final response fields also have explicit limits. Output remains untrusted browser practice data, and cannot issue assessment XP or certificates.

Stop/abort and the outside-thread watchdog dispose execution resources. Hiding the page or releasing the last mounted editor closes the coordinator; an unused prepared interpreter also expires after two idle minutes. A failed background initialization does not start an automatic retry loop; a deliberate Run permits retry. The five-second execution budget and separate startup deadline remain in force. Background preparation uses real device CPU and memory, and cannot guarantee a per-process memory quota.

Interactive `input()` still replays source using earlier answers. This update does not turn it into a paused/resumable interpreter. The first visit, rapid consecutive runs before preparation finishes, an expired prepared slot, or slow/low-memory devices can still incur startup delay.

### Measured local startup

Three samples per mode used native Chromium 151 with pinned assets served on loopback, in one browser context. The program was small. Asset/browser caches may already have been warm, so the unprepared case must not be described as a clean first-ever download.

| Median measurement | Unprepared | Prepared |
| --- | ---: | ---: |
| Initialization before Run | None | 2,041.8 ms |
| Run to execution started | 1,953.9 ms | 0.5 ms |
| Run to result | 2,013.2 ms | 36.1 ms |

Preparation moves work before the click; it does not remove interpreter initialization or accelerate arbitrary Python computations by this ratio. These are local samples, not guarantees for Windows, hosted networks or all learner devices. Raw samples and limitations are in [evidence/python-startup-v1.7.1.json](evidence/python-startup-v1.7.1.json). The runner browser suite, `pnpm test:runner`, contains the reproducible startup fixture and boundary checks; exact executed results belong in [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md).

## D1 read-budget changes

Audit references: database/scaling findings in §2 and performance/capacity findings in §7. The free allowance counts scanned rows, so a single expensive query can consume thousands of reads even with few active users.

Migration **0016_read_budget.sql** adds an atomic `user_learning_stats.playground_runs` counter with an initial backfill and insert/delete/update triggers. Account and achievement reads use this counter instead of recounting all playground history. Partial indexes skip unverified quizzes when retrieving recent verified results and skip finalized assessments during unfinished-attempt expiry cleanup. The readiness schema check requires the new counter to exist.

Notification previews now select recent broadcast and personal candidates independently, merge at most twice the requested preview size and query receipts for the final page. Visibility, dismissal and ordering rules remain enforced. The exact unread count remains separate and can still be costly for long notification histories.

The native local D1 benchmark uses 15 synthetic learners and actual `D1Result.meta.rows_read`, not a query-count proxy. Selected larger-fixture results:

| Query | Before: rows read | Current: rows read |
| --- | ---: | ---: |
| v1.5 leaderboard versus current summaries | 225,403 | 15 |
| One learner's practice summary | 10,001 | 11 |
| v1.7 playground count versus new counter | 5,001 | 1 |
| v1.7 notification preview versus new query | 13,502 | 94 |
| Expired unfinished assessment selection | 69,992 | 2 |

The larger fixture has 150,000 learning attempts, separate playground history and 15,000 notifications. An unchanged exact unread badge reads **9,002 rows** in that stress fixture. At that particular cost, 556 badge queries alone would exceed five million reads. Exact rank, dismissed histories, administration and background maintenance also retain variable costs. No live Cloudflare account metrics were available, and no universal 15-user quota guarantee is justified.

Run `pnpm benchmark:d1:reads` for disposable local native D1 measurements. Read [D1_READ_QUOTA_STATUS.md](../D1_READ_QUOTA_STATUS.md) for fixture details, write costs, current limits and hosted Row Metrics checks. Python initialization/execution itself is browser work; recording authenticated learning/playground activity can still consume D1 reads and writes.

## Files and compatibility

| Area | Main complete files | Compatibility impact |
| --- | --- | --- |
| Runner preparation and output | `runner/src/protocol.ts`, `runner/src/frame.ts`, `runner/src/runtime.ts`, `src/lib/python-worker-bridge.ts`, `src/lib/python.ts` | App and runner must both use protocol `pylabs-python-v2`; an old/new pairing cannot execute. |
| Editor lifecycle and display | `src/components/code.tsx`, `src/components/lesson-client.tsx`, `src/components/playground-client.tsx` | Shared preparation is released on unmount; hidden pages stop active execution. Input replay is unchanged. |
| D1 counters and indexes | `migrations/0016_read_budget.sql`, `src/db/learning-schema.ts`, `src/db/summary-queries.ts`, `src/db/queries/analytics.ts`, `src/db/queries/learning.ts`, `src/app/api/health/route.ts` | Apply 0016 before code that reads the new column. Backfill and index construction incur one-time row reads/writes. |
| Notification reads | `src/db/queries/notifications.ts` | Exact counts and permissions are preserved; preview SQL changes without an API contract change. |
| Reproducible read-cost evidence | `script/benchmark-d1-reads.mjs`, `script/fixtures/d1-read-queries.json`, `docs/evidence/d1-row-reads.json` | Local synthetic data only; does not measure the operator's hosted account. |

The source ZIP contains complete files. [CHANGED_FILES.md](../CHANGED_FILES.md) and [COMPLETE_UPDATED_FILES.md](../COMPLETE_UPDATED_FILES.md) are generated complete-file companions; their baseline is the earlier P0/P1 source, so they include retained P2 changes as well as this patch. No new secret, third-party service, or Python asset version is required by v1.7.1.

## Install locally

Keep existing runtime data and local configuration outside the distributed source package. Stop both development servers before replacing source. From the updated repository, with Node 24 and pnpm 11.19.0:

```bash
pnpm install --frozen-lockfile
pnpm db:migrate:local
pnpm runner:assets
```

For an existing database, the migration command applies only missing migrations, including 0016 after 0015. Do not renumber, overwrite or manually rerun already recorded migrations. Review [MIGRATION_ROLLBACK.md](../MIGRATION_ROLLBACK.md) and take a consistent backup before upgrading valuable data. Initial installation also requires the `.env.example` configuration and password validation described in [README.md](../../README.md).

Use these exact local public values when opening the app at `http://127.0.0.1:3000`:

```dotenv
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
NEXT_PUBLIC_PYTHON_RUNNER_URL=http://127.0.0.1:8788/python-runner.html
```

Run `pnpm runner:dev` in one terminal and `pnpm dev` in another. Both must be restarted after this upgrade. Reload open app tabs to replace cached protocol-v1 code. The runner URL must include `/python-runner.html`; a 404 at its root `/` does not test the execution page. `localhost` and `127.0.0.1` are allowed development hosts, but use one app hostname consistently. A plain HTTP LAN IP is not a secure browser context; use loopback locally or HTTPS for another device.

## Deploy and verify

Use the [deployment checklist](../DEPLOYMENT_CHECKLIST.md) and environment-specific build values. Apply migrations first, then promote matching runner/app versions in the same change window:

```bash
pnpm db:migrate:d1:staging
pnpm runner:deploy:staging
pnpm deploy:cf:staging
```

After staging acceptance, the corresponding production commands are `pnpm db:migrate:d1`, `pnpm runner:deploy`, and `pnpm deploy:cf`. These commands act on remote resources; the supplied repository does not execute them on the operator's behalf. Existing client tabs must reload after the protocol change. Keep matching older app/runner artifacts for a coordinated rollback, and retain compatible additive schema unless performing the documented structural rollback in maintenance.

Verify prepared/unprepared runs, output arriving before completion, Stop, timeout, replayed input, navigation/hidden-tab cleanup, and a fresh interpreter on the next run. Check readiness and representative learning/notification flows after migration. Preserve all 56 upload formats and attachment-only access. Record hosted D1 Row Metrics during real classroom and maintenance periods before making a quota or capacity claim.
