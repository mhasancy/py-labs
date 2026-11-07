# P8: Foundations content

Owner decision 2026-11-07: author in batches of about 5 lessons per PR. Quiz size stays at 15 per lesson with at least one question of each of the 9 kinds; Lab target is 6 to 8 tasks with at least one of each of the 7 kinds. Every runnable item is checked by `pnpm validate:labs` and `pnpm validate:quiz-kinds`; `tests/content-coverage.test.ts` lists the lessons whose authoring is finished.

## Batch 1 (branch `feat/p8-foundations-1`, stacked on `feat/r4-home`)

Lessons: what-is-python, first-program, variables-constants, data-types-conversion, operators.

- [x] 7 Lab tasks per lesson (write, complete, fix, predict, trace, refactor, challenge), 35 in total, validated on CPython.
- [x] Quiz bank: q11 to q15 (filler concept questions) replaced by true-false, multi-select, fill-blank, order-lines and match-output questions; bank stays 15.
- [x] Coverage test for the authored lessons.
- [x] Fix the one test that assumed every quiz question is single choice.
- [ ] Not done in this batch: prose trims (1,200 to 1,800 words), merges (syntax-comments into first-program, operator-precedence into operators), moving lessons into `python-foundations-v1` modules, the content budget validator. These change what the live legacy course shows and need the release plan (below).

## Owner decision (2026-11-07): rebuild, no legacy

The legacy course is retired, lesson by lesson trims and the module move go ahead, old certificates stop verifying, and Foundations releases when its lessons are done. Done in `feat/p8-retire-legacy` (stacked on batch 1): the 12 modules became 16 modules in three courses (`content/m1.json` to `m16.json`), hidden and merged lessons left the modules (introspection, math-statistics, project-credit-card, list-algorithms, map-filter-reduce, syntax-comments, operator-precedence, sets-dicts, dict-methods, variable-arguments, scope-recursion; their files stay in `content/`), the legacy plumbing was removed, finals and certificates are per course.

Still open: Foundations is released with lesson prose not yet trimmed; hidden lessons' unique content is not yet merged into the surviving lessons; completion of a hidden lesson does not count for its survivor (no aliasing was built); modules `projects-practical`, `object-model`, `robust-python`, `projects-in-depth` have no module Labs yet.

## Superseded question

A lesson belongs to one module and one course. Moving lessons into Foundations modules empties the legacy modules while the legacy course is still released and issuing. Prose trims also change the live lessons. Decide before the next batch whether trims and the module move happen lesson by lesson now (legacy shrinks as we go) or in one switch when Foundations releases.

## Later batches

- [x] Batch 2: if-else, for-loop, while-break-continue, input-output, lists (branch `feat/p8-foundations-2`; the for-loop, lists and dictionaries Lab samples from P6 kept).
- [x] Batch 3: tuples, strings, string-methods, dictionaries, sets.
- [x] Batch 4: nested-data-structures, specialized-collections, functions, function-arguments, recursion.
- [x] Batch 5: projects (guessing-game, tip-calculator, todo-list). Project Labs avoid `input()` and test the core logic; the validator has no stdin.
- [ ] Foundations release checks: prose trims (1,200 to 1,800 words), merging hidden lessons into survivors, completion aliasing for hidden lessons, content budget validator. Still open.
