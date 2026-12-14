# Exam skills module: content plan (plan T15, owner answer Q7)

Status: **approved by the owner on 2026-12-14 ("Approve as proposed": E1, E2 and E3 as recommended below).** Written on branch `claude/exam-skills-module`.

Read with: `content/CONTENT_SPEC.md` (lesson budget, quiz kinds, Lab task shapes), `docs/THREE_COURSE_PLAN.md` section 4, `content/course-plan.json`.

## Owner decisions this plan needs

| # | Question | Proposal |
|---|---|---|
| E1 | Which course holds the module? | **Python Foundations, as module 7, after the projects module (m6).** Every lesson uses only lists, loops, functions and strings, all taught in m1 to m5. Practical Python is the other option. |
| E2 | Does the Foundations final exam and certificate then cover module 7? | **No for now.** Keep it out of the final exam's question pool for one season, so certificates already earned and the 80% pass rule mean the same thing. Revisit at the next season boundary. If the answer is yes, the final exam gets questions from module 7 from the next deploy. |
| E3 | Which pseudocode style does lesson 5 teach? | **The Cambridge IGCSE and O Level (0478 and 2210) style** (`DECLARE`, `←`, `OUTPUT`, `INPUT`, `FOR ... TO ... NEXT`, `WHILE ... ENDWHILE`, `REPEAT ... UNTIL`, `IF ... THEN ... ELSE ... ENDIF`, `PROCEDURE` and `FUNCTION`). Lesson 5 says plainly that boards differ and that PyLabs is not linked to any exam board. |

## Module

- **id** `exam-skills`, file `content/m19.json`, title "Exam skills", blurb: "The algorithms, checks and test data school computing exams ask for, and how to turn exam pseudocode into Python."
- **Lessons, in order:** `standard-algorithms`, `validation-checks`, `test-data`, `two-d-lists`, `pseudocode-to-python`. The order is deliberate: 2D lists come after the single-list algorithms they reuse, and pseudocode comes last because it translates all four.
- **Budget for each lesson** (Foundations rules, checked by `pnpm validate:lessons`): 1,200 to 1,800 prose words; one `concept_explanation`; exactly 2 worked examples; 3 common pitfalls; 1 real-world example; key takeaways; FAQ; minutes within 25% of words / 150. No `input()` in examples or Labs (the typed value goes in a variable). No emoji, no em dash.
- **Quiz for each lesson:** exactly 12 questions: 5 easy, 5 medium, 2 hard; every kind at least once (`concept`, `predict-output`, `spot-the-bug`, `syntax`, `true-false`, `multi-select`, `fill-blank`, `order-lines`, `match-output`); at least 3 `predict-output`.
- **Lab for each lesson:** 8 tasks (the spec allows 6 to 8): `write`, `complete`, `fix`, `predict`, `trace`, `trace`, `refactor`, `challenge` last. Two trace tasks because tracing is the exam skill. No set printed unsorted.
- **Also:** a cheat sheet card for the module in `content/cheatsheets.json`; further reading in `content/related-references.json`; then `pnpm content` regenerates `src/content/*` (no hand edits); `STATS` drives the counts on Home and in `llms.txt`.

## Lesson 1: `standard-algorithms` ("Standard algorithms")

- **Objectives:** use linear search to find a value or report it missing; sort a list with bubble sort and explain each pass; total, count, find the minimum, maximum and average with one loop; say why the built-ins (`sum`, `min`, `max`, `sorted`) give the same answers.
- **Concept sections:** Totalling and counting; Minimum and maximum (start from the first item, not 0); Average (total divided by count, and the empty list); Linear search (stop when found, a flag or `return`); Bubble sort (passes, swaps, the early stop when a pass swaps nothing); Built-ins and when an exam wants the loop.
- **Worked examples:** (1) class test marks: total, count over 50, average, highest and lowest in one loop; (2) bubble sort of five numbers printing the list after each pass.
- **Pitfalls:** starting `minimum = 0` with all-positive data; dividing by `len` of an empty list; a search loop that prints "not found" for every item instead of once at the end.
- **Real world:** a shop finding the cheapest price on a list.
- **Lab:** write a counting loop; complete a linear search; fix a bubble sort with a wrong range; predict the list after one pass; trace a linear search (index, item, found); trace one bubble sort pass (i, list, swapped); refactor a manual total to `sum()` with the same output; challenge: return the position of the largest value and how many times it appears.

## Lesson 2: `validation-checks` ("Validation checks")

- **Objectives:** tell validation from verification; write range, length, type, presence and format checks; compute and check a modulus 11 check digit; repeat a check until the data is valid (using a list of attempts, not `input()`).
- **Concept sections:** Why programs check data; Range and length checks; Presence and type checks (`str.isdigit`, `try`/`except ValueError` named as "the next course" with a one-line preview only); Format checks with string methods (no regular expressions); Check digits (modulus 11, worked by hand); Validation versus verification (double entry, visual check).
- **Worked examples:** (1) a function `valid_age(text)` returning a reason string for each failed check; (2) an ISBN-10 style modulus 11 check digit calculator.
- **Pitfalls:** `"12".isdigit()` is True but `"-3".isdigit()` is False; checking range before type; a length check on a number instead of its text.
- **Real world:** a school sign-up form rejecting a date of birth in the future.
- **Lab:** write a range check; complete a format check for a code like `AB1234`; fix a presence check that accepts spaces; predict the output of five checks; trace a check digit sum (position, digit, product, total); trace a validation loop over a list of attempts; refactor nested `if`s into one function returning early; challenge: validate a list of usernames and print each with its first failed check.

## Lesson 3: `test-data` ("Test data")

- **Objectives:** choose normal, abnormal, extreme and boundary data for a rule; write a test table (input, type of data, expected result); test a function with `assert`; find the bug a boundary test reveals.
- **Concept sections:** What testing is for; Normal, abnormal, extreme (the edges that are allowed); Boundary data (each side of a limit, as exam boards define it); A test table in plain Python (a list of tuples and a loop); `assert` as an automatic check; Off-by-one errors.
- **Worked examples:** (1) test table for "accept marks 0 to 100" run as a loop that prints pass or fail; (2) a grading function with a `<` that should be `<=`, caught by a boundary test.
- **Pitfalls:** treating extreme and boundary as the same thing (state the PyLabs definitions once and use them throughout); testing only normal data; an `assert` with a message that hides the actual value.
- **Real world:** a lift that must refuse more than its maximum load.
- **Lab:** write a test table for a rule; complete expected results; fix a function a boundary test fails; predict which tests fail; trace a test loop (input, expected, actual, result); trace a range check at its edges; refactor repeated `if` tests into a table and a loop; challenge: write the smallest set of tests that catches three planted bugs.

## Lesson 4: `two-d-lists` ("2D lists")

- **Objectives:** build a list of lists for a table; read and change one cell with `grid[row][col]`; loop over rows and columns with nested loops; total a row and a column; search a 2D list.
- **Concept sections:** A table as a list of rows; Indexing a cell (row first); Nested loops in order; Row totals and column totals; Searching a grid; The copy trap (`[[0] * 3] * 3`).
- **Worked examples:** (1) three students' marks in three tests: each student's total and each test's average; (2) a noughts-and-crosses board printed as a grid, with one move placed.
- **Pitfalls:** swapping row and column; `[[0] * 3] * 3` sharing one row; `range(len(grid))` used for columns.
- **Real world:** a cinema seating plan marking booked seats.
- **Lab:** write a grid printer; complete a column total; fix a loop that swaps rows and columns; predict the output after a shared-row change; trace a nested loop (row, col, value, total); trace a grid search (row, col, found); refactor index loops to loops over rows with the same output; challenge: find the row with the highest total and print its index and total.

## Lesson 5: `pseudocode-to-python` ("From pseudocode to Python")

- **Objectives:** read exam-style pseudocode; translate assignment, input, output, selection, both kinds of loop, arrays and procedures into Python; turn Python back into pseudocode; know the differences that cause marks to be lost (arrays starting at 1, `REPEAT ... UNTIL` running once, integer division).
- **Concept sections:** Why exams use pseudocode; Assignment, `INPUT` and `OUTPUT`; `IF` and `CASE` (to `if`/`elif` and `match` named as later only); `FOR ... NEXT`, `WHILE`, and `REPEAT ... UNTIL` (as `while True` with `break`); Arrays from 1 versus lists from 0; `PROCEDURE` and `FUNCTION` with `RETURNS`; `DIV` and `MOD` to `//` and `%`.
- **Worked examples:** (1) a pseudocode algorithm that totals an array of 10 marks, translated line by line; (2) a `REPEAT ... UNTIL` validation loop, translated with the input as a list of attempts.
- **Pitfalls:** an off-by-one from arrays starting at 1; `REPEAT ... UNTIL` turned into a `while` that never runs; `/` where the pseudocode means `DIV`.
- **Real world:** reading a recipe written for someone else and cooking it in your own kitchen.
- **Lab:** write Python for a short pseudocode block; complete a translation; fix a translation with an off-by-one; predict what a pseudocode algorithm outputs; trace pseudocode (as Python) with a `REPEAT` loop; trace a `FUNCTION` call; refactor a translated `while` counter into a `for` loop; challenge: translate a 15-line pseudocode bubble sort.

## Checks when the content is written

- `pnpm content`, then `pnpm validate:lessons` and `pnpm validate:labs` (CPython runs every example, block and Lab task), then the content tests.
- `src/content/stats.json` counts go up; Home and `llms.txt` read `STATS`; `public/llms.txt` is edited by hand only where it states numbers.
- Guide: no new page; the module appears in the course and Lab lists by itself.
- AGENT_LOG entry and the plan's T15 boxes.

## Estimate

Five lessons, 60 quiz questions and 40 Lab tasks, about the size of one existing module and a half. Written and validated in one branch, one lesson per commit.
