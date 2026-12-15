# Testing and tidy code module: content plan (plan V15)

Status: **approved by the owner on 2026-12-15 (E1 to E5 as proposed); lessons written.** Spike result: `unittest.main()` and `doctest.testmod()` find nothing in the runner, so the lessons load tests by class and find examples with `DocTestFinder`. Written on branch `claude/testing-module` (cut from `claude/quiz-pools`); the lessons are written on the same branch after approval.

Read with: `content/CONTENT_SPEC.md`, `content/course-plan.json`, and the model for this plan, `2026-12-14-data-structures-algorithms-module-content-plan.md`.

## Owner decisions this plan needs

| # | Question | Proposal |
|---|---|---|
| E1 | Which course and where? | **Practical Python, as a new module after `stdlib` (m11) and before the projects module (m12).** The lessons need functions, classes and exceptions (all taught earlier in Foundations and Practical) and they lead into the Practical projects. Python in Depth already has `assert-defensive`; this module teaches `assert` as a testing tool and does not repeat that lesson. |
| E2 | Does the Practical Python final exam and certificate cover the module? | **No for now,** the same stance as Exam skills and Data structures and algorithms: keep it out of the final exam's pool for one season (`inCertificate: false`). Revisit at the next season boundary. |
| E3 | How do `unittest` and `doctest` run in the browser? | Both are in the Python standard library that PyLabs already ships. A lesson runs a test with `unittest.main(argv=["run"], exit=False)` and `doctest.testmod()`, which print a plain report. **Before writing, a short spike runs both in the runner and records the result.** If one cannot run there, its lesson is replaced by a read-and-trace lesson and I will come back to you. |
| E4 | Which five topics? | `assert` as a test (with a tiny test function), `unittest`, `doctest`, `dataclasses`, `enum`. The first three are about checking code; the last two are about tidier data. Order below. |
| E5 | Names | Module title "Testing and tidy code". |

## Module

- **id** `testing-tidy-code`, file `content/m22.json`, course `practical-python-v1`, blurb: "Check your code with tests, and keep your data tidy with dataclasses and enums."
- **Lessons, in order:** `assert-tests`, `unittest-basics`, `doctest-examples`, `dataclasses-intro`, `enum-choices`.
- **Budget for each lesson** (Practical Python rules, checked by `node script/validate-lessons.mjs`): the prose range for the course; one `concept_explanation`; exactly 2 worked examples; 3 common pitfalls; 1 real-world example; key takeaways; FAQ; minutes within 25% of words / 150. No `input()` in examples or Labs. No emoji, no em dash.
- **Quiz for each lesson:** a bank of 18 (7 easy, 8 medium, 3 hard; every kind at least once; at least 3 `predict-output`); an attempt draws 12 (plan V13). Every code answer is run in real CPython.
- **Lab for each lesson:** 8 tasks: `write`, `complete`, `fix`, `predict`, `trace`, `trace`, `refactor`, `challenge` last. No check depends on timing, order of a set or the learner's machine.
- **Also:** a cheat sheet card in `content/cheatsheets.json`; further reading in `content/related-references.json` (PyLabs references, cheat sheets and projects first, at most one python.org link, owner answer R6); then `pnpm content` regenerates `src/content/*`. `STATS` drives the counts on Home and in `llms.txt`.

## Lesson 1: `assert-tests` ("Testing with assert")

- **Objectives:** write a function and a few `assert` lines that check it; read an `AssertionError` and its message; choose test cases (a normal one, an edge, a wrong input); put the checks in one test function and run it; say what a test cannot prove.
- **Concept sections:** Why test; `assert` in one line; The message after the comma; Normal, edge and bad cases (links to Foundations test data); A test function that prints "all passed"; When a test fails, fix the code first; What tests do not prove; `assert` is for tests and for bugs, not for checking user input (points to Depth `assert-defensive`).
- **Worked examples:** (1) `average(marks)` with four asserts, one fails, the fix; (2) a `test_all()` function that runs a list of (input, expected) pairs and counts passes.
- **Pitfalls:** testing only the case that already works; changing the test to match a wrong answer; using `assert` to validate input.
- **Real world:** checking change at a till.
- **Lab:** write a function and one assert; complete an assert with the expected value; fix a test that expects the wrong value; predict which assert fails; trace a test loop (case, result, passed); trace a failing run (case, got, expected); refactor repeated asserts into a table-driven test; challenge: write cases that catch a function with three planted bugs.

## Lesson 2: `unittest-basics` ("Tests with unittest")

- **Objectives:** write a `TestCase` class with `test_` methods; use `assertEqual`, `assertTrue`, `assertRaises`; use `setUp`; read the report (dots, F, E, the summary line); run it with `unittest.main(argv=["run"], exit=False)`.
- **Concept sections:** From asserts to a test class; The `test_` naming rule; The assert methods; Testing that an error is raised; `setUp` for shared data; Reading the report; One behaviour per test; Why tests live next to the code.
- **Worked examples:** (1) tests for a `Stack`-style or `Account` class with `assertEqual`; (2) a test that `withdraw` raises on too little money, with `setUp`.
- **Pitfalls:** a method not named `test_...` that never runs; testing two behaviours in one method; tests that depend on each other's order.
- **Real world:** a checklist a pilot runs before every flight.
- **Lab:** write a test method; complete `assertRaises`; fix a test that is never run; predict the summary line; trace a run (test, result); trace `setUp` and two tests (state after each); refactor repeated setup into `setUp`; challenge: write the tests that find the bug in a given class.

## Lesson 3: `doctest-examples` ("Examples that test themselves")

- **Objectives:** write a docstring with `>>>` examples; run them with `doctest.testmod()`; read a doctest failure; know when doctest is the right tool (small pure functions) and when it is not.
- **Concept sections:** An example inside the docstring; The `>>>` and the expected line; Running the examples; Reading a failure; Output must match exactly (spaces, quotes, `True`); Examples as documentation; Doctest versus unittest.
- **Worked examples:** (1) `is_even` and `clamp` with two examples each; (2) a failing example fixed two ways (the code or the docs).
- **Pitfalls:** an expected line that differs by a space; examples that print a set or a dictionary in an unstable order; examples that need input or the clock.
- **Real world:** a recipe that shows the finished dish.
- **Lab:** write a docstring example; complete the expected output; fix an example with the wrong output; predict the failure count; trace which example fails (example, got, expected); trace a run with three examples; refactor a comment into a doctest; challenge: write examples that cover a function's edge cases.

## Lesson 4: `dataclasses-intro` ("Dataclasses")

- **Objectives:** replace a hand-written `__init__` and `__repr__` with `@dataclass`; give fields types and defaults; use `field(default_factory=list)`; compare two dataclasses; make one frozen; say when a plain class or a dictionary is better.
- **Concept sections:** The boilerplate problem; `@dataclass` and the fields; Defaults and `default_factory`; The free `__repr__` and `==`; `frozen=True`; Changing a field and `dataclasses.replace`; Dataclass or dictionary or class.
- **Worked examples:** (1) a `Book` class written by hand, then as a dataclass, with the same output; (2) a `Playlist` with a list field using `default_factory` and a shared-default bug shown.
- **Pitfalls:** a mutable default (`[]`) rejected or shared; forgetting the type annotation so the field is not a field; expecting `frozen` to make a list inside it unchangeable.
- **Real world:** a contact card.
- **Lab:** write a dataclass; complete a default; fix a mutable default; predict a printed dataclass; trace field values through two instances; trace an `==` comparison; refactor a hand-written class to a dataclass with the same output; challenge: a frozen `Point` used as a dictionary key.

## Lesson 5: `enum-choices` ("Enums")

- **Objectives:** define an `Enum` for a fixed set of choices; read `.name` and `.value`; compare members with `is` and `==`; loop over an enum; look up by value; use `auto()`; use an enum in a dataclass field.
- **Concept sections:** Strings that should have been a choice; A first `Enum`; `.name` and `.value`; Comparing members; Looping and lookup by value; `auto()`; Enums with dataclasses (links lesson 4); When a constant or a string is enough.
- **Worked examples:** (1) a `Colour` enum replacing three string constants, with a loop and a lookup; (2) an `Order` dataclass with a `Status` enum field and a function that moves it to the next status.
- **Pitfalls:** comparing a member to its raw value; adding two members with the same value by accident; changing a member (they are fixed).
- **Real world:** traffic light states.
- **Lab:** write an enum; complete a lookup by value; fix a comparison with a raw string; predict `.name` and `.value`; trace a loop over members; trace a status moving through an order; refactor string constants to an enum; challenge: a function that returns the next member and wraps round.

## Checks when the content is written

- First, the spike: `unittest.main(argv=["run"], exit=False)` and `doctest.testmod()` run in the runner and print a report (record it in `docs/TESTING_EVIDENCE.md`). Every example is also run by the CPython validators.
- `pnpm content`, then `node script/validate-lessons.mjs`, `validate-quiz.mjs`, `validate-labs.mjs`, `validate-cheatsheets.mjs`, then the scoped content tests. Fix the test counts that pin lesson and module totals (as V14 did).
- Guide: no new page; the module appears in the course and Lab lists by itself. If a page's text names a count it reads `STATS`.
- The module stays out of the course final exam's pool (E2).
- AGENT_LOG entry, What's new item, the lesson SEO titles, and the plan's V15 box.

## Estimate

Five lessons, 90 quiz questions (five banks of 18) and 40 Lab tasks. One lesson per commit, validated lesson by lesson. V16 (data and databases) gets its own plan after this one ships.
