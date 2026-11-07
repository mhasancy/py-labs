# P8: Foundations content

Owner decision 2026-11-07: author in batches of about 5 lessons per PR. Quiz size stays at 15 per lesson with at least one question of each of the 9 kinds; Lab target is 6 to 8 tasks with at least one of each of the 7 kinds. Every runnable item is checked by `pnpm validate:labs` and `pnpm validate:quiz-kinds`; `tests/content-coverage.test.ts` lists the lessons whose authoring is finished.

## Batch 1 (branch `feat/p8-foundations-1`, stacked on `feat/r4-home`)

Lessons: what-is-python, first-program, variables-constants, data-types-conversion, operators.

- [x] 7 Lab tasks per lesson (write, complete, fix, predict, trace, refactor, challenge), 35 in total, validated on CPython.
- [x] Quiz bank: q11 to q15 (filler concept questions) replaced by true-false, multi-select, fill-blank, order-lines and match-output questions; bank stays 15.
- [x] Coverage test for the authored lessons.
- [x] Fix the one test that assumed every quiz question is single choice.
- [ ] Not done in this batch: prose trims (1,200 to 1,800 words), merges (syntax-comments into first-program, operator-precedence into operators), moving lessons into `python-foundations-v1` modules, the content budget validator. These change what the live legacy course shows and need the release plan (below).

## Open question for the owner

A lesson belongs to one module and one course. Moving lessons into Foundations modules empties the legacy modules while the legacy course is still released and issuing. Prose trims also change the live lessons. Decide before the next batch whether trims and the module move happen lesson by lesson now (legacy shrinks as we go) or in one switch when Foundations releases.

## Later batches

- [ ] Batch 2: if-else, for-loop, while-break-continue, input-output, lists.
- [ ] Batch 3: tuples, strings, string-methods, dictionaries, sets.
- [ ] Batch 4: nested-data-structures, specialized-collections, functions, function-arguments, recursion.
- [ ] Batch 5: projects (guessing-game, tip-calculator, todo-list), then release checks for Foundations.
