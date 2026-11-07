# P9: Practical Python content and release

Owner decision 2026-11-07: P9 follows the P8 pattern. Author about 5 lessons per PR. Quiz size stays at 15 per lesson with at least one question of each of the 9 kinds. Lab target is 7 tasks per lesson, one of each of the 7 kinds (write, complete, fix, predict, trace, refactor, challenge). Every runnable item is checked by `pnpm validate:labs` and `pnpm validate:quiz-kinds`. `tests/content-coverage.test.ts` lists lessons whose authoring finished.

Practical Python (`practical-python-v1`) has 6 modules and 19 lessons: functional-python, files-data, next-steps, oop, stdlib-tools, projects-practical. Course stays `released: false` until the release task below.

## Batch 1 (branch `feat/p9-practical-1`, stacked on `feat/p8-retire-legacy`, PR #39)

Lessons: lambda-builtins, comprehensions, modules-packages, file-handling, pathlib-files.

- [x] Worktree `py-labs-p9` cut from `origin/feat/p8-retire-legacy`; dependencies installed.
- [x] 7 Lab tasks per lesson (comprehensions keeps its existing refactor task), validated on CPython.
- [x] Quiz bank: q11 to q15 replaced with true-false, multi-select, fill-blank, order-lines and match-output questions; bank stays 15.
- [x] Regenerate `src/content` with `pnpm content`.
- [x] Add the five lessons to `AUTHORED` in `tests/content-coverage.test.ts`.
- [x] `pnpm validate:labs`, `pnpm validate:quiz-kinds`, `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test`.
- [x] `docs/AGENT_LOG.md` entry and `docs/TESTING_EVIDENCE.md` addendum.
- [ ] Commit and open PR.

## Later batches

- [ ] Batch 2: json-handling, csv-processing, errors-exceptions, try-except-blocks, custom-exceptions.
- [ ] Batch 3: oop-classes, init-self-attributes, inheritance, regex-basics, datetime-dates.
- [ ] Batch 4: random-module, then the three projects (word-stats, expense-tracker, bank-account) and module Labs for `projects-practical`.
- [ ] Placement exam `practical-python-v1:placement` (one attempt per 24 hours, unlocks the next course, no certificate, 80% pass).
- [ ] Release checks, then set `practical-python-v1` `released: true`.

## Open questions

- Lesson prose trims and merged lessons are not part of batch 1 (same as P8).
- Hidden lessons (for example datetime-parsing) have no surviving-lesson aliasing.
