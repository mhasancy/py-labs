# P0 completion review, 2026-11-07

- [x] Locate THREE_COURSE_PLAN.md and identify its P0 acceptance criteria.
- [x] Compare each P0 item with implementation and recorded verification evidence.
- [x] Run focused checks where useful and report completion gaps.

Reviewed working copy: `.claude/worktrees/latest-branches-display-cb8ebe`, branch `feat/three-courses`, HEAD `159418e` plus uncommitted changes. The plan is `docs/THREE_COURSE_PLAN.md:152` in that working copy; it is absent from the main checkout.

Assessment: mostly implemented, not complete under the plan's per-phase green-CI requirement. The checked P0 box overstates acceptance.

Remaining work:

- Update `tests/e2e/helpers.ts:125`: it advances the clock four minutes and expects automatic completion, but the application now requires an explicit click. It is shared by learning, quiz-feedback and practice specs. `tests/e2e/learning.spec.ts:269` still asserts the completion button is disabled, while the new component disables it only during saving. These are source-confirmed contradictions; browser execution was not performed in this review.
- Remove or replace the obsolete timer arithmetic test in `tests/user-session-and-progress-reset.test.ts:137`. Remove the deleted timer test path from `package.json:36`.
- Remove obsolete setup comments in `.env.example:10-11`, including the reference to deleted `src/lib/xp/study-time.ts`.
- Resolve lint and failing assertions, then complete the missing verification gates and obtain green PR CI. The preceding agent's evidence omits coverage, verify, browser/a11y, Cloudflare build and bundle checks.
- Commit the intended work and merge through a green PR. P0 is currently uncommitted on `feat/three-courses` and is not present on main. The plan requires owner confirmation before applying the destructive migration; this review neither established that approval nor applied it to a persistent or hosted database.

Implemented areas inspected: timer action/coordinator/hook/components/admin page deletions; lesson/Lab/exam gate changes; session copy; XP/privacy/OpenAPI changes; removal of runtime access to the two timer tables. Migration 0029 drops only timer tables/index. Historical `lesson_timer` XP event identity remains intentionally to prevent duplicate awards. Runner/watchdog files are unchanged in this diff.

Minor copy mismatch: docs-client says "No time limit" although server-issued attempts still expire after one hour. The expiry is a valid integrity boundary, but copy should explain it.

Executed results: [TESTING_EVIDENCE.md, P0 independent review](TESTING_EVIDENCE.md#addendum-2026-11-07-p0-independent-review).
