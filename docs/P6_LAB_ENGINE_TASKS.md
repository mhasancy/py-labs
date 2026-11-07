# P6: Lab engine

Branch `feat/p6-lab-engine`, cut from `feat/p4-r3-shell` (includes P4, R3, P5). Stacked PRs agreed with the owner 2026-11-07: P6 (this), then P7 quiz kinds, then R4 Tier 1 pages. Quiz size stays at 15 per lesson.

## Design

- A lesson may carry `labTasks[]` in `content/lessons/<id>.json`. Each task is an exercise (prompt, starter, solution, expectedOutput, hints) plus `id`, `kind` and `title`. Kinds: `write`, `complete`, `fix`, `predict`, `trace`, `refactor`, `challenge`.
- The existing single lesson `exercise` stays as is (progress id = lesson id). Lab task progress id is `lab:<lessonId>:<taskId>`, stored in the same exercise-attempt table; no migration.
- Lab stays self-reported practice: sign-in required, zero XP, browser output proves nothing. Solutions, hints and expected output stay server-side (same secret split as `exercise`).
- Validator `script/validate-labs.mjs` runs every task solution on CPython and compares with `expectedOutput`; `fix` starters must not already pass; `refactor` solutions must satisfy the source rule; `trace` rows are checked against a real line trace.

## Tasks

- [x] Survey content pipeline, exercise projection, ExerciseCard, lesson page, tests.
- [x] Types and content pipeline: `LabTask`, `labTasks` through `content.mjs`, secret split, `labTaskCount` in lesson meta, content spec.
- [x] Server: `findExercise` and progress ids for `lab:` tasks; refactor source rule and predict prediction checked on the server.
- [x] Validator script plus unit tests; add to `pnpm verify` chain.
- [x] Sample tasks: one of each kind on existing lessons so every kind is exercised end to end.
- [x] UI: task picker, predict-then-run, trace table, kind badges; `/lab/[lessonId]` page.
- [x] `/lab` hub: course, module, lesson; filter by task kind; done/total per lesson.
- [x] Tests: unit, security (no secrets in client payload), a11y-relevant markup.
- [x] Docs: THREE_COURSE_PLAN P6 tick, CONTENT_AND_LEARNING_ENGINE, AGENT_LOG, TESTING_EVIDENCE.
- [x] Gates, commit, push, PR into `feat/p4-r3-shell` (stack).

## Notes

- Unsolved attempts write no `user_exercise_records` row; only a pass or a solution reveal does.
- `trace` tasks render a table and the read-only program, no editor. Predict tasks show a typed-prediction box above the editor.
- The hub per-lesson count uses `labKinds.length` as the task total, so hub pages never load task bodies for guests.
- Sample tasks: for-loop (write, trace), lists (predict, fix), functions (complete), comprehensions (refactor), dictionaries (challenge).
