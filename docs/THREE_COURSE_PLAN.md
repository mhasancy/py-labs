# Three courses, Labs, quiz types and redesign: plan

Status: P0 implementation and local verification complete; PR acceptance is tracked below. P1 and later phases remain proposals awaiting owner approval. Branch `feat/three-courses`, cut from `feat/catppuccin-theme` at `159418e` (that branch is left unchanged). Owner decisions are marked **Decision**. This file is also the task list for the work (AGENTS.md "Agent task list"); tick items as they land.

## 1. Why

The single course is 12 modules, 72 lessons and about 408,000 words. The median lesson is about 4,900 words (about 35 minutes of reading) while lessons claim 15 to 30 minutes. The spec targets absolute beginners, yet every lesson carries a beginner/intermediate/advanced ladder. Content lives in three overlapping sources (`content/m*.json`, `content/lessons/`, `content/enriched/`), and 61 lessons have a bespoke view in `src/app/lesson/[id]/*-view.tsx` (about 70,000 lines). Three short linked courses, one lesson renderer and one content source fix size, difficulty and maintenance together.

## 2. What the owner asked for

1. Three courses with prerequisites: Beginner, Intermediate (needs Beginner), Advanced (needs Intermediate).
2. A certificate for each course.
3. A leaderboard for each course.
4. "Practice" renamed to **Lab** everywhere.
5. Every lesson has a Lab covering every kind of code practice.
6. Every lesson quiz covers every kind of question.
7. Labs and quizzes reachable from their own menus.
8. Front page and the affected pages redesigned.

## 3. Courses

| Order | Id | Name | Badge | Prerequisite |
|---|---|---|---|---|
| 1 | `python-foundations-v1` | Python Foundations | Beginner | none |
| 2 | `practical-python-v1` | Practical Python | Intermediate | Foundations |
| 3 | `python-in-depth-v1` | Python in Depth | Advanced | Practical Python |

**Decision:** course names. Ids are permanent once a certificate is issued; names can change.

The old single course `python-from-scratch-v1` was deleted in the 2.0 restructure (owner decision 2026-11-27: hosted learner data is reset, so no old certificate or progress is kept). Its id must never be reused.

### Unlocking

A course unlocks when the learner holds the previous course's certificate, or passed the previous course's placement exam. The check runs on primary in every server action that serves or grades that course's Labs, quizzes and exams, not only in the page. **Superseded 2026-11-28:** the owner removed every progression lock; all courses, Labs, quizzes and exams are open, and the placement exam is an optional skill check.

Placement exam: `quiz_attempts` with `scope='final'` and `target_id='<courseId>:placement'`; no lesson gates; unlocks the next course only and never issues a certificate; bounded through the existing distributed budget (proposal: one attempt per 24 hours per course); same 80% `FINAL_PASS_RATIO`.

**Decision:** allow test out at all, and the retry interval.

## 4. Lesson map

Lesson ids never change; lessons move between courses, so progress rows stay valid. In a merge the first id survives, the second is hidden, and completion of either counts for the survivor. Progress rows are never deleted.

**Python Foundations (about 24 lessons):** what-is-python; first-program (+ syntax-comments); variables-constants; data-types-conversion; operators (+ operator-precedence); input-output; if-else; for-loop; while-break-continue; lists (+ the sort vs sorted part of list-algorithms); tuples; strings; string-methods; dictionaries (+ dict-methods); sets (+ sets-dicts); nested-data-structures; specialized-collections; functions; function-arguments (+ variable-arguments); recursion (+ scope-recursion). Projects: guessing-game, tip-calculator, todo-list.

**Practical Python (about 16 lessons):** lambda-builtins; comprehensions; modules-packages; file-handling; pathlib-files; json-handling; csv-processing; errors-exceptions; try-except-blocks; custom-exceptions; oop-classes; init-self-attributes; inheritance; regex-basics; datetime-dates (+ datetime-parsing); random-module. Projects: word-stats, expense-tracker, bank-account.

**Python in Depth (about 15 lessons):** iterators-generators; generator-expressions; generators-yield; decorators; context-managers; itertools-tools; dunder-methods; methods-class-static; encapsulation-property; type-annotations; pattern-matching; assert-defensive; regex-advanced; encodings-binary; data-pipeline. Projects: log-analyzer, caesar-cipher, password-generator.

**Removed (owner 2026-11-27):** introspection, map-filter-reduce, math-statistics and project-credit-card are deleted, as are the 8 merged-away lessons; a completion under a merged-away id counts for its survivor (progress and unlocks only, no XP).

**Lesson budget**, enforced by `script/validate-lessons.mjs` (`pnpm validate:lessons`, lessons listed in `content/course-plan.json`): 1,200 to 1,800 prose words in Foundations, 1,200 to 2,000 in Practical Python (owner 2026-11-26), up to 2,500 in In Depth; one concept section, 2 worked examples, 3 pitfalls, 1 relatable real-world example; no in-lesson Level 3 tier in Foundations; stated minutes within 25% of words / 150; no emoji, no em dash.

## 5. Certificates (one per course)

`certificate_issuance` already has `UNIQUE(user_id, course_id)`.

- Each course has its own final exam at `/exam/final/[courseId]`, saved as `scope='final'`, `target_id=<courseId>`. The gate checks only that course's modules.
- `issueCertificate(userId, courseId)` and `certificateForUser(userId, courseId)` take a course id. Verification accepts every known course id, including the legacy one.
- `/certificate` lists all three courses with state: locked, in progress, ready for final, earned (with verify link). Public lookup still returns minimal fields.

## 6. Leaderboards (one per course)

Today `/leaderboard` ranks `user_learning_stats` (global verified XP) with a frozen 2-hour top 20.

- Superseded by [XP_SEASONS_PLAN.md](XP_SEASONS_PLAN.md) (season and course leaderboards from one XP ledger). Original idea: new migration `0029_course_learning_stats.sql`: table `user_course_stats(user_id, course_id, xp, lessons_completed, updated_at, PRIMARY KEY(user_id, course_id))`, rank index `(course_id, xp DESC, lessons_completed DESC, user_id)`, `ON DELETE CASCADE` from users.
- `user_learning_stats` stays the verified XP authority. Course rows are derived: the existing atomic quiz-award batch adds one conditional UPSERT for the lesson's course, using the lesson-to-course map from the content bundle. No XP is invented for history.
- Backfill: a bounded, idempotent lease job sums existing `quiz_attempts.xp_earned` by course. NULL `xp_earned` stays unknown and is skipped.
- Eligibility, exclusion overrides and current names still come from primary at read time, as now.
- `/leaderboard` gets one tab per course, plus **Decision:** keep an "All courses" tab or drop it.

## 7. Lab (replaces "Practice")

### Naming and routes

- UI copy: Practice becomes Lab everywhere (nav, lesson, module, dashboard, achievements, docs).
- Routes: `/lab` (hub), `/lab/[lessonId]` (lesson Lab), `/lab/module/[moduleId]` (module capstone Lab). `/practice` and `/practice/[moduleId]` permanently redirect to the new paths.
- Code identifiers and stored exercise ids keep their current names so progress rows stay valid. Only labels and routes change.

### Lab task types (every lesson gets each type that fits the topic)

| Type | Learner does | Checked by |
|---|---|---|
| Write it | Solve from a prompt with empty starter | expected output and test cases |
| Complete it | Fill marked gaps in starter code | expected output |
| Fix it | Repair buggy code | expected output |
| Predict, then run | Type the expected output, then run to compare | typed prediction vs real output |
| Trace it | Fill a variable table step by step | table vs real trace |
| Refactor it | Rewrite working code to a stated rule (for example, use a comprehension) | same output plus a source check |
| Mini challenge | Short multi-part task using this lesson and earlier ones | test cases |

Target per lesson: 6 to 8 tasks, at least one of each fitting type, ordered easy to hard. Module capstone Labs keep the current module-lab gate (all lessons complete, every lesson quiz has a verified attempt).

### Lab rules

Unchanged by the redesign: sign-in required; Lab completion is self-reported practice with zero verified XP; browser output never proves mastery; Python runs only in the separate runner origin. Every task solution must run on CPython 3.12 and match its expected output, enforced by the validator.

## 8. Quizzes with every question type

Current banks: 15 multiple-choice questions per lesson in 4 kinds (concept 607, predict-output 328, syntax 73, spot-the-bug 72).

| Kind | Format | New? |
|---|---|---|
| concept | single choice | existing |
| predict-output | single choice on code | existing |
| syntax | which snippet is valid | existing |
| spot-the-bug | which line is wrong | existing |
| true-false | two options | new |
| multi-select | choose all that apply | new |
| fill-blank | type a short token into code | new |
| order-lines | drag lines into a working program (Parsons) | new |
| match-output | pair snippets with outputs | new |

Target per lesson: 12 questions, at least one of each kind, 5 easy / 5 medium / 2 hard. Every predict-output, fill-blank, order-lines and match-output answer is verified by running real Python.

Trust rules stay: answer keys never reach the browser before finalization; grading is server-side on a server-issued, owned, unexpired attempt; finalization is atomic and one-time. New kinds need typed answer shapes in `src/lib/assessment-contract.ts`, server grading with exact normalization rules (fill-blank trims surrounding whitespace only; multi-select is exact-set; order-lines compares line ids), and accessible keyboard controls (order-lines must work without drag).

**Decision:** keep 15 per lesson or move to 12. (Owner 2026-11-25: 12 for Foundations. Owner 2026-11-26: 12 for Practical Python and for Python in Depth, so every course uses 12.)

### Menus

- **Lab menu:** course, then module, then lesson Lab; filter by task type; shows done/total per lesson.
- **Quiz menu:** course, then module, then lesson quiz, module exam and final; filter by question kind for review practice. The existing `/quizzes`, `/review` and `/flashcards` stay under this menu.

## 9. Redesign

All UI uses tokens only (`docs/DESIGN_SYSTEM.md` "Rules for agents"); no Sparkles icon, no em dash.

| Page | Route | Change |
|---|---|---|
| Home | `/` | Course-first: three course cards (level, lesson count, hours, prerequisite, learner progress), one primary call to action, Lab and Quiz highlights, playground teaser. Drop the single-course stat wall. |
| Course picker | `/courses` (new) | Three courses with lock state and how to unlock. |
| Course page | `/course/[courseId]` (replaces `/course`) | Modules, progress, final exam and certificate state. `/course` redirects to the learner's current course. |
| Module | `/module/[id]` | Course breadcrumb, lesson list with Lab and Quiz status per lesson, capstone Lab. |
| Lesson | `/lesson/[id]` | One generic renderer for every lesson; end-of-lesson block links to its Lab and Quiz. |
| Lab hub | `/lab` (new) | Menu described above. |
| Lesson Lab | `/lab/[lessonId]` (new) | Task list by type with editor and terminal. |
| Quiz hub | `/quizzes` | Reorganised by course and kind. |
| Lesson quiz | `/quiz/[lessonId]` | Renders all nine kinds. |
| Leaderboard | `/leaderboard` | Course tabs. |
| Certificates | `/certificate` | Three-course list. |
| Dashboard | `/dashboard` | Per-course progress, next lesson, next Lab task. |
| Navigation | `src/components/nav.tsx` | Top level: Courses, Lab, Quiz, Playground, Reference; secondary menu for the rest. |

**Decision:** visual direction. I will share a mockup of Home and Lesson Lab for approval before building the other pages.

## 10. Phases (each is a PR with green CI)

Companion plans: [REDESIGN_PLAN.md](REDESIGN_PLAN.md) owns sections 9 and the page work in P4; [XP_SEASONS_PLAN.md](XP_SEASONS_PLAN.md) owns XP and replaces P5.

- [x] **P0 Remove study timers (implementation and local verification).** Delete the timer actions, coordinator, hook, study-time helpers, timer bar and banner, cheat-sheet timer, admin timer page and toggle, timer tests; remove timer gates from lesson completion, Lab and quiz paths, the multi-device timer check, XP and privacy page copy, OpenAPI and docs. Migration `0029_drop_study_timers.sql` drops `user_timer_records` and `user_lesson_timer_off` (permanent; needs owner confirmation). Past timer XP stays. Runner watchdogs, debounce and timeouts are not timers and stay.
  Implementation and local acceptance follow-up: [P0_COMPLETION_TASKS.md](P0_COMPLETION_TASKS.md). [PR #28](https://github.com/mhasancy/py-labs/pull/28) tracks final acceptance: merge only after all current-head CI checks pass. The owner selected stacking on feat/catppuccin-theme. Hosted migration rollout is separate.
- [x] **P1 Course structure and certificates.** `course` on modules, `COURSES` in the bundle, per-course final, certificate queries, legacy id, unlock helper on primary, tests (gating, bypass, legacy verification).
  Owner decisions 2026-11-07: machinery only (all current modules stay legacy, new courses unreleased until P8 to P10), placement allowed once per 24 hours, proposed names kept. Tasks and scope: [P1_COMPLETION_TASKS.md](P1_COMPLETION_TASKS.md); the placement exam for course X is `target_id='X:placement'` and unlocks the course that requires X.
- [x] **P2 One lesson renderer.** Move the 61 bespoke views onto the generic renderer the 11 project and generator lessons already use. Confirm in a built bundle that no client chunk ships quiz answer keys.
  Owner decision 2026-11-07: delete the views; JSON content wins. Also closed the generic renderer's answer leak and the scored-key exposure through `revealLessonSecret`. Tasks: [P2_COMPLETION_TASKS.md](P2_COMPLETION_TASKS.md).
- [x] **P3 One content source.** `content/lessons/<id>.json` only; `m*.json` keeps module metadata and order; retire `content/enriched/` and `script/merge-enriched.ts`.
  Owner decisions 2026-11-07: also removed legacy `blocks`/`keyPoints`, the worked-example XP path, `data/curriculum/enriched/` and its sync scripts, and stale root copies in lesson files. Tasks: [P3_COMPLETION_TASKS.md](P3_COMPLETION_TASKS.md).
- [x] **P4 Navigation, Lab rename and redesign shell.** Done on branch 2.0 (2026-11-24, rebuilt together with R3; see BRANCH_2_0_TASKS.md). Nav, Home, `/courses`, `/course/[courseId]`, module page, redirects from `/practice` and `/course`.
- [ ] **P5 Per-course leaderboards.** Replaced by XP_SEASONS_PLAN.md phases X1 to X3 (per course, per season).
- [x] **P6 Lab engine.** Done on branch 2.0 (2026-11-25, rebuilt from scratch; see BRANCH_2_0_TASKS.md). Task types, `/lab` hub, `/lab/[lessonId]`, validator that runs every solution. Tests written, not run.
- [x] **P7 Quiz kinds.** Contract types, server grading, accessible UI, quiz hub filters. (Rebuilt on 2.0, 2026-11-25; tests written, not run. Sample questions of each new kind on `for-loop` and `lists`; full banks are P8 to P10.)
- [x] **P8 Foundations content.** Lesson trims and merges, full Labs and quiz banks for about 24 lessons; validator gates the PR. (Rebuilt on 2.0, 2026-11-25: 20 lessons and 3 projects rewritten to the budget, 7 Lab tasks and 12 questions each, `pnpm validate:lessons` gate. Owner decision: content only; modules stay legacy and Foundations stays unreleased until a restructure step. Tests written, not run.)
- [x] **P9 Practical Python content and release**, with its placement exam. (Rebuilt on 2.0, 2026-11-26: 16 lessons and 3 projects rewritten to a 1,200 to 2,000 word budget, 7 Lab tasks and 12 questions each, `datetime-parsing` merged into `datetime-dates`; placement exam page `/exam/placement/[courseId]` and a locked-course card linking to it. Owner decision: no release yet; Practical Python, like Foundations, stays unreleased until the restructure step, so the placement page is a 404 until then. Tests written, not run.)
- [x] **Restructure and release (2026-11-27, order steps 2 to 5).** Six modules per course from the P8 to P10 notes, old course and 12 lessons deleted, merged-id aliasing and redirects, per-course final `/exam/final/[courseId]` and certificate `/certificate/[courseId]`, all three courses released.
- [x] **P10 Python in Depth content and release.** (Rebuilt on 2.0, 2026-11-26 to 27: 15 lessons and 3 projects rewritten to a 1,200 to 2,500 word budget, 7 Lab tasks and 12 questions each; the existing `exercise` is kept in all three projects and in `data-pipeline`. Owner decision: content only, no module move and no release; Python in Depth stays unreleased with the other two courses until the restructure step. Tests written, not run.)
- [x] Docs per phase (through the 2.0 restructure, 2026-11-27): `docs/CONTENT_AND_LEARNING_ENGINE.md`, `docs/DATABASE_AND_MIGRATIONS.md` (P5), `openapi.yaml` only if a REST route changes, `docs/TESTING_EVIDENCE.md` for executed results.

P2 and P3 come before the redesign so pages are rebuilt once on one renderer and one content source. Content authoring (P8 to P10) is the largest part: about 55 lessons with 6 to 8 Lab tasks and 12 questions each, roughly 400 Lab tasks and 660 questions, every runnable one verified.

## 11. Branch and merge

`feat/three-courses` sits on top of `feat/catppuccin-theme` because the redesign uses its tokens. **Decision:** merge the Catppuccin PR into main first, then rebase this branch on main (recommended), or keep stacking on Catppuccin.

## 12. Risks

- A wrong unlock check lets learners skip prerequisites or bypass the module-lab gate; enforce on primary and test bypasses.
- Changing the certificate hash input or the legacy id invalidates every issued certificate.
- Course XP must stay derived; a second writable XP total that drifts from `user_learning_stats` breaks the leaderboard and violates the XP invariant.
- New quiz kinds widen the grading surface; answer keys must stay server-side until finalization.
- Route renames break bookmarks and shared links without redirects.
- Hiding a half-finished lesson must not erase progress.
- Content volume is large; unverified Python in Labs or quizzes misleads learners, so the validator must run everything.
