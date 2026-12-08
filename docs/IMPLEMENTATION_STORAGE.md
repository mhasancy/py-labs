# Storage implementation, audit sections 1, 2, 3, 7, 9 and 10

The source audit is Markdown and has no stable page numbering. References below use its section headings and original source locations, not invented page numbers.

## Implemented boundaries

| Finding | Complete implementation files | Result |
|---|---|---|
| §3 P0/P1 quota counters were live-file proxies; deletes reset consumption | `migrations/0010_storage_accounting.sql`, `src/db/storage-schema.ts`, `src/lib/storage-accounting.ts`, storage functions in `src/lib/queries.ts` | Atomic admission via a single SQL INSERT with triggers; immutable attempted-PUT ledger and indexed rolling per-user hour check; durable monthly Class A/B counters. A refused admission never performs a PUT. PUTs with uncertain outcomes remain charged. DELETE is FREE. |
| §3 P1 retained/pending/global quota races | Same migration/module | Per-user 100 MiB and global **9,800,000,000 bytes** retained capacity include pending PUTs, old overwrite versions, and objects awaiting deletion. Full new bytes are reserved during an overwrite. Global limit uses decimal GB; UI labels binary quantities KiB/MiB/GiB. Uploaded turnover is a reporting metric, not a GB-month allowance. |
| §3 P1 metadata/R2 divergence and failed erasure | `src/jobs/orphan-cleanup.ts`, migration triggers, `src/app/actions/admin.ts` | Outbox is created before the PUT. File overwrite/deletion and account deletion atomically queue keys before metadata/cascades disappear. Only a confirmed R2 delete permits atomic inventory/capacity release. Failed jobs remain unreconciled, retry exponentially, and become visible dead letters at eight failures while retrying daily. |
| §3 P1 competing overwrites | `src/app/actions/playground.ts`, `src/components/playground-client.tsx`, migration | Required `expectedVersion`, admission and commit CAS, immutable keys, one winner. Loser PUT is retained in the cleanup queue. The compatibility query cannot complete an unreserved replacement. |
| §1 P1 memory amplification | `src/app/api/files/upload/route.ts`, `src/lib/upload-stream.ts`, `src/components/file-uploader.tsx` | Browser sends File as a raw body. Authentication, exact Origin, filename, size and atomic reservation precede body consumption. Bounded streaming checks exact length and initial binary signatures, preserves backpressure, and uses Workers FixedLengthStream for native R2's known-length requirement. No whole-file Buffer in the primary upload path. |
| §3 P1 delivery authorization/cache conflict; P2 range | `src/app/api/files/[id]/route.ts`, `src/lib/storage.ts` | Session and exact sharing authorization before ETag/range decisions. Attachment/nosniff/private-no-store, single ranges, authorized 304. R2 backend errors propagate instead of falling back to an ephemeral production filesystem. |
| §3/§10 shared-file safety | `src/app/actions/files.ts`, `src/components/file-report-control.tsx`, `src/app/admin/files/reports/page.tsx`, file-list UI | At the operator's request, all 56 extensions in `ALLOWED_EXTENSIONS` are accepted, including binary documents, macro documents, images, web files and archives. Both upload entry points share byte-preserving, exact-length streaming and recognizable executable-prefix rejection. No antivirus, archive extraction or inline preview is added. Existing quarantine flags remain enforced. Owners/current recipients can report; administrators review report metadata and quarantine access. Admin role alone never grants content access. Prefix rejection is not a malware scan. |
| §10 shared playground links | `src/app/playground/page.tsx`, playground action/client | A current recipient may load a Python file. Original is read-only to that recipient; edits stay local and Save creates an owned copy. Source never executes automatically. |

## Migration, baseline and rollout

1. Pause writes using `STORAGE_PAUSED=true`; stop old deployment writes before migrating. A configuration flag does not cancel requests already executing. Drain requests before taking a D1/SQLite snapshot and separate R2 inventory/export.
2. Apply existing migrations 0001–0007 and new 0008, 0009, **0010**, 0011, 0012, 0013 in lexical order. Never edit already applied migration files. D1 supports the conditional statements and SQLite triggers used here; no interactive transaction is held across R2.
3. Migration 0010 backfills inventory from live file rows and a **minimum known** legacy PUT ledger. It cannot reconstruct deleted historical uploads or overwrites. Writes and downloads on databases containing existing users are automatically blocked by `storage_policy_state.baseline_verified=0`; empty fresh databases start verified and must use a new dedicated bucket.
4. Reconcile the dedicated bucket's inventory and Cloudflare's current-month billing counts. Review legacy/unrecognized keys before enabling the inventory sweeper. Configure the correct dedicated BUCKET binding; never point this job at a shared multi-application bucket.
5. Record the baseline with the actual Cloudflare counts (never lower current counters). SQL template, with operator-verified integer values substituted:

```sql
INSERT INTO storage_months(month,class_a_ops,class_b_ops)
VALUES(strftime('%Y-%m','now'),ACTUAL_CLASS_A_COUNT,ACTUAL_CLASS_B_COUNT)
ON CONFLICT(month) DO UPDATE SET
 class_a_ops=MAX(class_a_ops,excluded.class_a_ops),
 class_b_ops=MAX(class_b_ops,excluded.class_b_ops);
UPDATE storage_policy_state SET baseline_verified=1 WHERE id=1;
```

If the old month cannot be reconciled, keep writes paused until a new UTC billing month, complete bucket inventory reconciliation, then establish that new month's baseline. Existing retained bytes remain charged across months.
6. Enable the authenticated maintenance cron route and invoke `cleanupOrphanedObjects()` from the configured handler. A run lists one page of 100 R2 objects and deletes up to 100 queued keys. A D1 **paid** plan is required for this budget; do not run the 10k launch on the free 50-query invocation ceiling. Unknown app-generated keys older than one hour are inventoried and deleted; list cursor persists across runs. Unrelated key formats are untouched. Run more frequently for larger inventories.
7. Confirm zero unexpected failed/dead-letter cleanup records, compare counters with R2 inventory, and test `STORAGE_PAUSED=false` in staging before production.

Diagnostic queries:

```sql
SELECT * FROM storage_accounts WHERE scope='global';
SELECT * FROM storage_months ORDER BY month DESC LIMIT 2;
SELECT status,COUNT(*) FROM storage_reservations GROUP BY status;
SELECT failed,COUNT(*),MIN(next_retry_at) FROM orphan_cleanup_queue WHERE reconciled=0 GROUP BY failed;
SELECT COUNT(*) FROM files WHERE quarantined=1;
```

## Breaking/API changes

- `POST /api/files/upload`: cookie session, exact app `Origin`, raw body, explicit `Content-Length`, URL-encoded `X-File-Name`. Success 201 `{ok:true,message}`; errors 400/401/403/409/411/413/415. Never use multipart for this route. Browser fetch(File) supplies a known length. The previous Server Action is limited by a 1 MiB total request-body cap; stale clients must reload for larger files. New UI uses streaming up to 25 MiB per file. Playground saves share the 1 MiB action cap; large source files remain downloadable.
- Upload limits (owner, 2026-12-07): the uploader sends one request per file, one after another, and refuses a selection of more than 10 files or more than 25 MiB before sending anything. The server never sees a batch: it enforces the 25 MiB per file (also the 0039 reservation trigger), the 56-extension allowlist, the executable-prefix rejection, 100 MiB per learner, 30 uploads per hour and the global caps. A script can send batches back to back; the hourly and storage limits bound that.
- The upload route is excluded from the middleware matcher, because Next buffers a body that passes through middleware and cuts it at 10 MB (`proxyClientMaxBodySize`). A reservation lasts 15 minutes. Playground opens at most 10 MiB of text into memory.
- `savePlaygroundFile` overwrites require the version returned by load/save or duplicate-name response. New files need no version. A stale write returns a conflict message; reload or Save copy. Concurrently created duplicate filenames remain permitted like Drive; object identity/version is authoritative.
- Initial shared playground files are copy-on-save. The Playground has no autosave: it saves only on Save or Ctrl+S. Local edits cannot overwrite the owner's file.
- All 56 operator-requested extensions in `ALLOWED_EXTENSIONS` are accepted for new uploads. No schema/environment change is needed for this policy update. Already-quarantined files stay quarantined: migration, import and moderation share one flag without reliable provenance, so bulk clearing is unsafe. See `UPLOAD_FORMATS_UPDATE.md` for the exact list and installation instructions.
- Account/file deletion revokes access immediately; physical deletion is asynchronous and retryable. Capacity remains charged until confirmed. Recipient copies already downloaded cannot be recalled.
- PUT reservations consume 30 operations per rolling hour per user and 900,000 Class A per UTC month globally. GETs use an atomic monthly counter capped at 9,000,000 Class B. Native HEAD is currently used only by tooling/tests; any new user-facing HEAD path must call the meter before R2.
- `ALLOW_LOCAL_STORAGE=true` permits explicitly configured Node production tests; never enable it on the production Worker. Missing R2 in production otherwise fails closed.

## Rollback for 0010

Prefer a forward repair. Do not deploy the old unmetered uploader against the new database, and do not simply drop the outbox or ledger. Keep STORAGE_PAUSED=true during rollback.

If a full rollback is required: disable cron; stop/drain writes; export current D1 state and R2 inventory; restore the pre-migration D1 snapshot into a separate database; restore the matching object set into a separate bucket; reconcile objects created after the snapshot using the preserved 0010 inventory/outbox; deploy a read-only prior release against those restored resources. Worker version rollback alone does not roll back D1 or R2. Retain immutable consumption evidence and carry forward already consumed billing operations. Only re-enable writes after a corrected forward release and replay of necessary post-snapshot changes.

## Tests and external validation

`tests/storage-accounting.integration.test.ts` exercises real migrated SQLite queries with simulated R2 outcomes: concurrent quota reservation, deletion counter bypass, racing CAS, PUT-success/response-failure, failed deletion retry, account erasure, unknown/late PUT reconciliation, decimal capacity, pause, immutable evidence, and authenticated streaming admission before reading the request. `tests/upload-stream.security.test.ts` covers exact length, truncation, overflow and split executable signatures. Existing native R2, sharing, playground and storage-safety suites are updated for the version/units contract.

Run `pnpm test:integration` and `pnpm test:security`, then the full typecheck/lint/test/verify gates. Tests simulate R2 failures; they do not prove production bucket IAM, public-access settings, Cloudflare billing baselines, or 10,000 concurrent upload capacity. Stage maximum-size overlapping uploads in workerd, abort mid-stream, revoke a share before range/304 requests, and exercise the deployed cron with a deliberately failing R2 binding before the launch gate is approved.

Primary API references: [Cloudflare R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/) and [Workers FixedLengthStream](https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/).

The browser quota-meter regression also calls the public `storageUsed` query against actual SQLite: bind the complete `user:<id>` TEXT key, since binding a JavaScript number inside SQL concatenation can produce `user:2.0` while INTEGER-column triggers write `user:2`. The regression verifies live and pending-deletion balances, then confirmed cleanup.
