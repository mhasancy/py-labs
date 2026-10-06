# v1.7.4 update — quiz feedback and steadier execution

Date: 2026-09-08. This patch addresses the reported quiz selection/result feedback, missing XP award, Playground flashing and clipped administrator sidebar control. It preserves server-scored assessments and the independent Python execution origin. Audit references are §6 execution isolation, §7 execution overhead and §10 learner feedback/accessibility; the original Markdown audit has no stable page numbers.

## Quiz answering and results

- Selecting an answer now gives it a distinct cyan fill/border and selected marker. Moving Back/Next retains that selection. Color is accompanied by text/icon and pressed-state feedback.
- After the server finalizes the attempt, correct and incorrect answers use green/red treatment, check/cross icons and explicit labels. The review shows the correct answer, the learner's wrong choice or an unanswered label, and the explanation. Correctness is not revealed before a saved assessment is submitted.
- The result includes a trophy, score, percentage, elapsed time and the actual XP added by that attempt. Start quiz and Start a new attempt have relevant play/retry icons.
- Guest practice still earns no saved XP. A historical attempt without a recorded award says the award is unavailable; it does not display an invented number or reset the learner's total.

### What the XP number means

XP weights are unchanged. For the same learner, scope and target, a newly improved best score adds **5 XP per additional correct answer**. Achieving a perfect score for that target for the first time adds **15 XP**. A repeat or lower result earns no additional XP unless it establishes the first perfect result under the existing policy.

Example for successive attempts at the same ten-question quiz:

| Saved result | XP added by this attempt |
|---|---:|
| First attempt: 2/10 | 10 |
| Repeat: 2/10 | 0 |
| Improve to 7/10 | 25 |
| First perfect result: 10/10 | 30 |

Migration `0017_quiz_xp_awards.sql` adds nullable `quiz_attempts.xp_earned`. Finalization records the actual incremental award in the same SQL statement as the verified result, before the existing summary trigger updates the target's best score. A valid retry returns the original stored award and does not award it again. The generated `user_learning_stats.xp` remains the authoritative total; this column is an immutable receipt, not a second balance.

The receipt uses the indexed best-score row for that learner/scope/target. It does not scan attempt history or subtract two unrelated global totals. Existing attempts remain `NULL` because today's best score cannot reconstruct what each old attempt earned. There is no historical award backfill, but rehearse the additive CHECK validation and migration cost against your database size.

## Playground behavior

The terminal keeps the previous result visible while a new Run starts, with a small previous-output label. New streamed output, a prompt or the final result replaces it. It no longer deliberately clears to an empty panel on every Run. Prompt focus uses `preventScroll`, the output/help area retains its structure, and background interpreter preparation does not animate or replace the visible terminal.

Editor save/autosave actions no longer request route revalidation that can redraw the active page in this Next version. The editor commits the returned file identity/version locally; Drive reads current uncached owner data when opened or navigated to. Run accounting already avoided route revalidation and retains that behavior. Authentication, storage authorization, reservations and overwrite-version checks remain in force. A started run still records one activity event; answering its input prompts records none.

One save is in flight per editor, with one coalesced successor. A queued save reads the latest draft and the previous save's committed file version when it starts; background autosave cannot replace an explicit overwrite/save-copy decision. Switching documents or leaving the editor invalidates stale UI responses and queued work. An already committed storage write remains saved; it cannot silently replace the newly selected document's identity or state.

Successful saves mark Drive dirty in the same tab. A cached Drive view refreshes only when `/files` is actually active, including a back/forward return; the running Playground never receives that refresh. File-picker requests also ignore responses for a superseded load. This is local tab coordination, not cross-tab synchronization.

The toolbar wraps at narrower widths and keeps Run/Stop together. Streamed output follows the bottom of the terminal only while the learner is already near that bottom; scrolling up to read earlier output is respected. Scrolling is confined to the terminal rather than moving the whole page.

Live `input()` retains the same interpreter and source snapshot through the entire Run. Independent Runs consume fresh interpreters on the separate origin. Stop, explicit batch stdin, no downloads before first Run, extensionless standard-library delivery and the 5-second active / 120-second prompt / 300-second absolute deadlines remain. Python remains the pinned Pyodide/WebAssembly engine. First activation may still need asset loading and initialization; this is not a guarantee of instantaneous execution or an identical implementation to Programiz.

## Administrator navigation

The desktop collapse/expand button now occupies its own row below the sidebar header, inside the sidebar's padding. It no longer extends beyond an overflow-clipped edge or sits underneath the fixed site navigation. The 40-pixel control has panel icons, a visible label when expanded, a tooltip, keyboard focus styling and expanded/control semantics. The mobile menu retains a separate trigger; its hidden drawer is inert and Escape/Close returns focus to the trigger.

## Upgrade on Windows

Stop the app and runner with `Ctrl+C`. Preserve `.env.local`, the existing database and uploads, and take a consistent backup. Replace source, then run from the updated project directory:

```powershell
pnpm install --frozen-lockfile
pnpm db:migrate:local
```

**Apply migration 0017 before starting the v1.7.4 app.** The migrator applies missing migrations through 0017 in order. Do not manually replay recorded migrations or delete the database. If a column is missing, confirm the app and migrator use the same `PYLABS_DB`.

Start `pnpm runner:dev` and `pnpm dev` in separate terminals, then hard-refresh the app with **Ctrl+Shift+R**. Existing administrators do **not** need reseeding or a password reset. This patch adds no secret, environment variable or dependency requirement. The runner remains on `pylabs-python-v3`; retain a matched app/runner pair and refresh old clients during rollout.

For hosted staging, run `pnpm db:migrate:d1:staging` before `pnpm runner:deploy:staging` and `pnpm deploy:cf:staging`. After acceptance, use the corresponding production migration and deployment commands from [DEPLOYMENT_CHECKLIST.md](../DEPLOYMENT_CHECKLIST.md). Running a deployment command alone does not apply D1 migrations.

For code rollback, keep the additive nullable column and roll back to a compatible hardened app/runner pair. Older writers can omit the receipt; those attempts remain unavailable in the award display. Do not rewrite historical totals or remove recorded receipts. Schema recovery is documented in [MIGRATION_ROLLBACK.md](../MIGRATION_ROLLBACK.md).

## Verification scope

Executed checks belong in [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md). The targeted browser specifications cover quiz selection/review/XP, terminal stability and administrator control positioning at desktop/mobile sizes. Browser execution was unavailable in this workspace; collected test cases and source inspection are not a visual pass. Validate the reported Windows/browser behavior, light/dark themes, keyboard operation, repeated runs, live prompts and autosave before promotion.

No hosted D1 daily-quota measurement, numerical execution-speed claim or 10,000-learner capacity result is introduced by this patch. Existing measured read-cost evidence and outstanding deployment gates still apply.
