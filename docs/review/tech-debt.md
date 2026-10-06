# Technical debt inventory

Date: 2026-10-05. Branch: `codebase-architecture`. Scope: the five areas requested. Report only; no source file was edited.
Method: `git ls-files`, `git grep`/`grep` reference counts, `git log` dates, file sizes. I did **not** run any test, build or gate. Anything marked *unverified* rests on a static search that dynamic references could defeat.

## Task list (repo rule: list first, tick as done)

- [x] Legacy shims `src/lib/queries.ts`, `src/db/queries.ts`
- [x] Raw SQL at the action/route boundary (check the claim against code)
- [x] One-off scripts in `script/`
- [x] Overlapping docs
- [x] Tracked `graphify-out/` and `docs/evidence/`
- [x] Score and rank, write phased plan
- [x] Add `docs/AGENT_LOG.md` entry

## Scoring

Priority = (Impact + Risk) x (6 - Effort), each 1-5 (Effort inverted). Max 50.

## Ranked inventory

| # | Item | Type | Impact | Risk | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | Tracked `graphify-out/` (320 files, ~34 MB on disk, 17 commits since Aug) | Infra | 4 | 3 | 1 | **35** |
| 4 | Two session-pruning paths (maintenance route skips the idle cutoff) | Code | 2 | 3 | 1 | **25** |
| 2 | Tracked `docs/evidence/` (85 files, 16 MB, 73 untouched since 2026-09-12) | Infra/Doc | 3 | 3 | 2 | **24** |
| 3 | Raw SQL left at action/route boundary (3 places, not the "admin/auth actions" in the brief) | Code | 2 | 3 | 2 | **20** |
| 5 | Overlapping docs: 4 stub pages, 6 version-update docs, 2 generated file manifests | Doc | 4 | 2 | 2 | **24** |
| 6 | One-off content/seed scripts in `script/` (apply-ladder-learning 1,117 lines) | Code | 3 | 2 | 2 | **20** |
| 7 | Legacy query shims, used by 14 test files, 0 src files | Architecture | 2 | 2 | 2 | **16** |
| 8 | Duplicate agent-skill folders (`skills/`, `.claude/skills/`) | Infra | 2 | 1 | 1 | **15** |
| 9 | Duplicate logging allowlist (`logEvent` vs `createLogger`) | Code | 2 | 3 | 3 | **15** |
| 10 | Duplicate quarantine paths | Code | 1 | 3 | 3 | **12** |

Items 4, 9 and 10 come from the "Known debt" section of `docs/ARCHITECTURE.md`; they were not in your list but sit in the same ledger, so I scored them.

## Findings

### 1. Tracked `graphify-out/` (priority 35)

- 320 tracked files. 283 are `cache/` entries (159 semantic, 122 AST). 20 are dated snapshot folders (`2026-09-27` … `2026-10-05`) each holding a full `graph.json` of roughly 7.6–8.1 MB; ~32 MB of the total is those snapshots.
- It is rewritten constantly: 17 commits touch it since 2026-08-01 out of 216 total, and the working tree currently shows it modified. Every refresh is a multi-megabyte binary-ish diff that nobody reviews.
- `script/git-hooks/pre-commit` has a special case allowing `graphify-out/`-only commits to land on `main`. That exception exists only because the directory is tracked; it is a hole in the "never commit to main" rule.
- The git pack is only 19 MiB because compression is good, but each clone pays for history, and dated snapshots will keep growing it.
- **Fix:** add `graphify-out/` to `.gitignore`, `git rm -r --cached` it, delete the dated snapshot folders, then drop the pre-commit exception. Keep the graph local; the CLAUDE.md rules only need it present on disk.
- **Decision needed:** whether any teammate or CI consumes the committed graph. Nothing under `.github/` or `script/` reads it (only the pre-commit hook mentions it), so I expect no.

### 2. Tracked `docs/evidence/` (priority 24)

- 85 files, 16 MB. Per-release copies repeat: `v171`…`v190` each have bundle, coverage summary, coverage-html.zip (five zips), release-scan, runner-assets, worker-smoke JSON. 73 files date from one commit on 2026-09-12; they are frozen snapshots, not living evidence.
- The repo's own rule says executed results go to `docs/TESTING_EVIDENCE.md` only (116 KB). Binary zips and Lighthouse HTML reports in git are the opposite of that.
- Some are referenced by `script/analyze-bundle.ts` and by docs (`TESTING_EVIDENCE.md`, `SECURITY_AUDIT_SUMMARY.md` and others), so deletion must be paired with link fixes. I did not enumerate every link; *unverified*.
- **Fix:** keep the latest release's set (`p2-*` and `v190-*` plus whatever `analyze-bundle.ts` reads), move older sets and the five coverage zips to release artifacts or an operator-held archive, and leave a one-line pointer in `docs/INDEX.md`. Do not delete anything cited as proof for a still-open claim without checking the citation.

### 3. Raw SQL at the action/route boundary (priority 20)

The brief describes this as "admin/auth actions that still use raw SQL". The code and docs disagree with that:

- `docs/ARCHITECTURE.md` ("Known debt") says Phase 1 already moved `setForceNameChange`, `insertFileReport`, `moderateReportedFile`, `liftFileQuarantine` and `isLessonCompleted` into their domains.
- My grep confirms it. Under `src/app/actions/` and `src/actions/` the only direct database call is `feedback.ts:30`, a Drizzle `insert(...).run()`. No `rawGet/rawAll/rawRun` calls remain in any action.
- The remaining places: `src/app/actions/feedback.ts`, `src/app/api/health/route.ts` (8 raw calls, table-existence probes), `src/app/api/internal/maintenance/route.ts` (2 raw calls, expiry deletes).
- **The root `CLAUDE.md` is stale here:** it says "a few admin/auth actions still do — known debt". That sentence is now wrong and misdirects reviewers. One-line fix.
- Separate from this: 9 other files outside `src/db/` call `raw*` by design (`xp/service.ts` 14 calls, `auth-security.ts` 8, `assessment.ts` 6, jobs, rate limiting). `docs/ARCHITECTURE.md` documents these as deliberate subsystem-owned SQL, so I do not count them as debt. They are the largest part of the raw-SQL surface, though, and the biggest if you ever want a pure domain boundary.
- **Fix:** move the feedback insert to `src/db/queries/` (security test currently mocks `getDb`, so it needs a small change); put the maintenance deletes behind query functions (this also solves item 4); leave health probes as is since they intentionally test table presence.

### 4. Two session-pruning paths (priority 25)

- `pruneExpiredSessions` in `src/db/queries/sessions.ts` applies expired and idle (`SESSION_IDLE_DAYS`) cutoffs but is called only from tests.
- Hourly maintenance runs its own `DELETE` that ignores idle sessions. Idle sessions are refused at lookup so this is not an access hole, but rows accumulate and the tested code is not the code that runs.
- **Fix:** make the maintenance route call `pruneExpiredSessions`. Small, but touches session deletion, so it needs a test run and primary-path review. Cheapest high-value item on the list.

### 5. Overlapping docs (priority 24)

156 tracked files under `docs/`, ~1.1 MB of Markdown outside evidence. Concrete overlaps:

- **Four stub pages** with the same boilerplate paragraph and a pointer to a runbook: `DATABASE_AND_MIGRATIONS.md` (638 B), `STORAGE_AND_R2.md` (625 B), `AUTHENTICATION_AND_SECURITY.md` (648 B), `DATA_IMPORT.md` (642 B). They duplicate `MIGRATION_RUNBOOK.md`, `IMPLEMENTATION_STORAGE.md`, `IMPLEMENTATION_AUTH.md` and `IMPLEMENTATION_DATABASE.md`.
- **Release-history sprawl** (~100 KB): `V1_7_1_UPDATE` through `V1_7_6_UPDATE`, `V1_9_0_UPDATE`, `RELEASE_NOTES_SINCE_1_5.md`, `VERSION_LOG.md`, plus root `CHANGELOG.md`. Several have been superseded by later versions of the same facts.
- **Planning docs for finished phases:** `P2_IMPLEMENTATION`, `P2_DOMAIN_REFACTOR`, `P2_FRONTEND`, `P2_PRIVACY_AND_OPERATIONS`, `modernization-plan.md`, alongside `PERFORMANCE_IMPROVEMENTS` and `DATABASE_PERFORMANCE`.
- **Overlapping reports:** `READINESS_REPORT`, `VERIFICATION_REPORT`, `POST_LAUNCH_VALIDATION`, `D1_READ_QUOTA_STATUS`, `D1_READ_REPLICAS`.
- **Generated lists committed as docs:** `CHANGED_FILES.md` (42 KB), `COMPLETE_UPDATED_FILES.md` (51 KB), and root `RELEASE_SHA256.json`/`MANIFEST.md`. `release.py` writes the SHA manifest into the zip, so a tracked copy goes stale on the next release. Whether `CHANGED_FILES`/`COMPLETE_UPDATED_FILES` are produced by a script was *unverified*; I found no script producing them.
- **`docs/AGENT_LOG.md` is 108 KB** and grows each session. It is required by the repo rules, so keep it, but consider rolling entries older than a release into `docs/archive/`.
- **Fix:** collapse the four stubs into one redirect list in `INDEX.md` and delete them (fix inbound links first); fold the V1_7_x notes into `CHANGELOG.md`; mark finished P2 plans as archived rather than deleting. Do not merge or rewrite security/privacy/retention docs without the owner, since AGENTS.md says to keep them consistent with implemented behavior.

### 6. One-off scripts in `script/` (priority 20)

- 49 top-level entries. Most are wired into `package.json` or CI and are not debt (analyze-*, verify-*, smoke-*, benchmark-*, release.py, scan-secrets.py, security-tools lock).
- **Content-migration scripts, all landed between 2026-09-18 and 09-28 and never in CI:** `apply-ladder-learning.ts` (1,117 lines, 70 KB, the largest file in the directory), `convert-enriched-to-blocks.ts`, `merge-enriched.ts`, `update-lesson-titles.ts`, `titles-map.ts`. `apply-ladder-learning.ts` imports `titles-map.ts`; nothing imports `apply-ladder-learning.ts` except its own `package.json` script. If the curriculum migration they perform is finished, they are now dead weight with a re-run risk (they rewrite content).
- **No package.json or CI reference (*unverified* against dynamic use):** `titles-map.ts` (helper of `update-lesson-titles` and `apply-ladder-learning`), `sqlite-import-core.ts` (helper of `import-sqlite.ts`), `verify_practice.py`, `prepare-notification-migration.sql` (SQL for an already-applied migration; migrations are immutable), `worker-binding-check.ts`. `verify_practice.py` has no reference at all.
- **Import/seed trio** (`import-sqlite.ts`, `sqlite-import-core.ts`, `seed*.ts`): AGENTS.md says the legacy import script is not for current backups. Keep seeds; the import path is a candidate to archive.
- `script/__pycache__/` is git-ignored and not tracked; it only needs deleting locally.
- **Fix:** for each candidate, confirm the content it generates is already committed and a re-run is a no-op, then move to `script/archive/` (or delete) with an AGENT_LOG note. `apply-ladder-learning.ts` first, since it is the biggest and most dangerous to leave runnable.

### 7. Legacy query shims (priority 16)

- `src/lib/queries.ts` and `src/db/queries.ts` are two lines each and re-export `src/db/queries/index`. Together with `index.ts` that is a three-hop chain.
- **No production code imports either shim** (zero hits in `src/`). Only tests do: 14 files (e.g. `critical-paths`, `file-sharing`, `notifications`, `leaderboard-admin`) import `@/lib/queries` dynamically, plus `tests/db/queries/architecture.test.ts` and `users.test.ts`, which assert the shim's export parity on purpose.
- So the shims are not hurting production. They cost clarity: they hide which domain owns a function and tests written against the barrel can mask a domain cycle.
- **Fix:** repoint the 14 tests to the owning domain modules, then delete both shims and keep one parity test pointing at `index.ts`. The parity tests are the reason to do this last. Risk is low but it is a wide mechanical edit, and AGENTS.md says compatibility exports preserve old consumers, so check no external caller (docs, scripts, runner) depends on them first. Nothing in `script/` or `runner/` imports them.

### 8. Duplicate agent skill folders (priority 15)

- `skills/{find-skills,grill-me}` and `.claude/skills/{find-skills,grill-me}` both tracked, with `skills-lock.json`. Your working tree currently has staged deletions for the same folders under `.commandcode`, `.grok`, `.hermes`, `.minimax`, `.openhands` and `.qwen`, so a cleanup is already underway.
- **Fix:** finish it: pick one canonical location. Tracked `.claude/.headroom_wrap_*` files are local tool state and probably belong in `.gitignore`.

### 9 and 10. Logging allowlist and quarantine duplicates (priority 15 and 12)

Both are documented in `docs/ARCHITECTURE.md` and I did not re-examine the code. The logging one carries privacy weight (two allowlists with different string checks); the quarantine one carries behavior risk (one path clears any file, the other only reported files). Do these with the owner and a test, not as cleanup.

## Phased remediation (beside feature work)

**Phase A. This week, under an hour each, no behavior change**
1. Untrack `graphify-out/`, ignore it, drop the pre-commit exception (item 1).
2. Fix the stale sentence in root `CLAUDE.md` (item 3).
3. Finish the skill-folder cleanup (item 8).

**Phase B. Next sprint, low risk**
4. Maintenance route calls `pruneExpiredSessions` (item 4). Needs `pnpm test:security` and review of the primary path.
5. Delete the four stub docs and fold the V1_7_x notes into the changelog (item 5).
6. Archive evidence from before the latest release (item 2).

**Phase C. Later, planned edits**
7. Archive finished content scripts (item 6).
8. Move the feedback insert into a query domain and update its mocking test (item 3).
9. Repoint 14 tests off the shims and delete them (item 7).
10. Logging allowlist and quarantine consolidation, with owner sign-off (items 9, 10).

## What I did not check

- No gate was run, so nothing here proves a test still passes after any suggested change.
- I did not read every doc for inbound links before suggesting deletions.
- I did not audit `src/` for dead exports or unused dependencies (see `docs/review/ponytail.md` for the over-engineering pass).
- The stub-doc and content-script classifications are judged from sizes, dates and reference counts, not from reading all of them.
