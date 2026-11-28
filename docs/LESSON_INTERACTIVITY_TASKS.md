# Lesson interactivity tasks (2026-11-27)

Owner request: `/lesson/introduction-to-python` reads as a static page. Reference builds: the Nov 6
staging deploy (`pylabs-staging` version 812dd0bf, commit 0624967) and `feat/catppuccin-theme`
(`src/app/lesson/[id]/what-is-python-view.tsx`: Robot Game, turtle drawing, preset playground, token
ribbon, guess cards, myths). Foundations learners start around grade 6, so lessons lead with doing,
not reading. 2.0 has one data-driven renderer (`src/components/lesson/`), so the games are reusable,
authored `activities` blocks rather than 60 hand-built views. Lessons stay open to guests and earn
nothing; no scored quiz key reaches the page.

## Round 1 (owner: "too texty", superseded in part)

- [x] Concept code blocks runnable; worked examples predict-first; pitfalls run-the-bug then reveal; FAQ reveals; takeaway tick list
- [x] `code_anatomy` and `code_tour` fields (replaced by `activities` types `anatomy` and `tour` in round 2)

## Round 2: game-first activities

- [x] `activities` field: types `cards`, `anatomy`, `playground`, `robot`, `tour`, `turtle`, `compare`, `guess`, `myths`
- [x] Build shape checks (`script/content/activities.mjs`), guess cards may not repeat a scored question
- [x] `pnpm validate:lessons` runs `tour` and `anatomy` programs on CPython
- [x] Renderer: activities first, concept folded into "Read the notes", short jump bar
- [x] Pilot: Introduction to Python (`what-is-python`) with all nine types, robot game 3 levels, turtle 5 shapes and 3 challenges
- [x] Focused tests, browser play-through, axe on the new sections (both themes)
- [x] CONTENT_SPEC.md documents `activities`
- [x] Author activities for the other Foundations lessons (round 7 and round 8)

## Round 3: duplicates and naming

- [x] Practice card title "Practice this lesson in the Lab" (all lessons)
- [x] Lesson 1: remove repeated NameError, capital Print and x = x + 1 teaching; rename guess section
- [x] Skip deep-dive cheat sheet when a Syntax section exists (all lessons)

## Round 4: save the page, tidy the layout

- [x] Deck (one card at a time, Back/Next, "2 of 3", dots) for worked examples, pitfalls, guess cards and myths (all lessons for examples and pitfalls)
- [x] Bookmark moved into the header facts row, right side; less space after the breadcrumb
- [x] Jump bar pills spread evenly when they fit, scroll when not
- [x] Draw with code in one view: canvas with code under it, shapes, sliders and challenges beside; challenges stay ticked once met
- [x] Meet Python and Uses merged into one section (`cards.more`)
- [x] Activity progress: ticks on jump-bar pills and "n/9 done", kept in the browser
- [x] Robot game stars against the fewest moves (breadth-first search); every pilot level proved solvable in a test
- [x] Lab card heading "Keep going in the Lab", so it no longer repeats the practice card's "Practice this lesson in the Lab"

## Round 5: owner review doc ("intro to python lesson improvement suggestions.docx")

- [x] Jump bar: no bottom line when it sticks on scroll
- [x] One stepper pattern everywhere (status line, Back/Next, progress bar like "Watch it run"); Deck uses it, counter readable
- [x] Your first line: clear stepper header (part n of m, Back/Next, progress)
- [x] Try it: one example at a time in the stepper
- [x] Robot game: one level at a time in the stepper; grid and controls centred; program list in 3 columns with dividers, filled down each column
- [x] Draw with code: reset button no longer over the drawing; one shape at a time in the stepper; both panels centred
- [x] Compare: one language at a time in the stepper
- [x] Guesses and myths: counter visible (stepper header)
- [x] Notes: open/close indicator
- [x] Syntax: card background like the other sections
- [x] Worked example: fits one view (code and prediction side by side on wide screens)
- [x] Pitfalls: stepper above the card so spare deck height no longer pushes Back/Next down (owner to confirm this was the issue)
- [x] Outro: lesson cheat sheet opens as cards in a modal; spaced review card beside quiz and Lab

## Round 6: four next-step boxes, richer uses, one place per fact

- [x] Outro: lesson cheat sheet is the fourth "Where to go next" box (2 by 2, 4 across on wide screens)
- [x] "Python is all around you": a lead line, two-sentence tiles with a real example each, readable text size
- [x] References: an official doc with the same label as a reference entry (print() twice) shows once
- [x] Deep dive: activity lessons drop Why it matters, Learning objectives and Next steps (Meet Python, the header and the Next lesson link already say them)
- [x] Explore: "What is Python used for" search replaced (repeated "Python is all around you")
- [x] Lesson 1 content: guess cards no longer answered by earlier cards (name, text repeat); Try it drops the tip that repeats pitfall 1; Fast maths task no longer the worked example's minutes in a day; Fix the bug no longer repeats the myth's "Errors are clues"; Notes drop "Why so many people choose Python"; traceback FAQ (said four times) replaced
- [x] Content build, lesson validation, focused tests, typecheck, lint; browser look at 1440 and 390

## Round 7: Your First Python Program (`first-program`) gets the lesson 1 treatment (2026-11-28)

- [x] Activities: toolkit cards with "neat output is everywhere" tiles, tap-to-inspect `print(..., sep=, end=)`, six-preset playground (fix-the-bug is a missing comma, not a pitfall repeat), robot round two (3 harder levels), code tour, six guesses clear of the scored quiz, line-rule myths that do not repeat the FAQ
- [x] Extras: learn titles name the activities, two plain explore searches, short doc labels
- [x] Content build, lesson validation, focused lesson tests
- [ ] Browser look at `/lesson/first-program` (not run, owner rule)

## Round 8: every other Python Foundations lesson gets the lesson 1 treatment (2026-11-28)

Owner: "in all lessons of /course/python-foundations-v1, make the page as per the vibe of /lesson/introduction-to-python, in batch wise". Per lesson: an `activities` block (cards with real-world tiles, tap-to-inspect line, six-preset playground with a fix-the-bug, a code tour, guesses clear of the scored quiz, myths, plus turtle, robot or compare where the topic fits) and plain extras (learn titles that name the activities, two plain explore searches, short doc labels). One batch per module, content build and lesson validation after each.

- [x] Batch 1 (module 1): `variables-constants`, `data-types-conversion`
- [x] Batch 2 (module 2): `operators`, `input-output`, `if-else`, `for-loop`, `while-break-continue`
- [x] Batch 3 (module 3): `lists`, `tuples`, `strings`, `string-methods`
- [x] Batch 4 (module 4): `dictionaries`, `sets`, `nested-data-structures`, `specialized-collections`
- [x] Batch 5 (module 5): `functions`, `function-arguments`, `recursion`
- [x] Batch 6 (module 6 projects): `project-guessing-game`, `project-tip-calculator`, `project-todo-list`
- [x] Content build, lesson validation, focused lesson tests after the last batch
- [x] Every playground preset run on CPython: normal ones exit cleanly, every Fix the bug raises its error
- [ ] Browser look at the reworked lessons (not run, owner rule)

## Round 9: every Practical Python lesson gets the Foundations treatment (2026-11-28)

Owner: "in all lessons of /course/practical-python-v1, update them as per the vibe of /course/python-foundations-v1, do them in batch wise". Same recipe as Round 8: an `activities` block per lesson (toolkit cards with real-world tiles, tap-to-inspect line, six-preset playground ending in a fix-the-bug, a code tour, guesses clear of the scored quiz, myths) and plain extras (four learn titles that name the activities, two plain explore searches, two short doc labels). Reading prose, quizzes and exercises stay as they are. One batch per module, content build after each.

- [x] Batch 1 (functional tools): `lambda-builtins`, `comprehensions`, `modules-packages`
- [x] Batch 2 (files and data): `file-handling`, `pathlib-files`, `json-handling`, `csv-processing`
- [x] Batch 3 (errors): `errors-exceptions`, `try-except-blocks`, `custom-exceptions`
- [x] Batch 4 (OOP): `oop-classes`, `init-self-attributes`, `inheritance`
- [x] Batch 5 (standard library): `regex-basics`, `datetime-dates`, `random-module`
- [x] Batch 6 (projects): `project-word-stats`, `project-expense-tracker`, `project-bank-account`
- [x] Content build and lesson validation after the last batch
- [ ] Browser look at the reworked lessons (not run, owner rule)

## Round 10: every Python In Depth lesson gets the Practical Python treatment (2026-11-28)

Owner: "in all lessons of /course/python-in-depth-v1, update them as per the vibe of /course/practical-python-v1, do them in batch wise". Same recipe as Round 9: an `activities` block per lesson (toolkit cards with real-world tiles, tap-to-inspect line, six-preset playground ending in a fix-the-bug, projects five numbered build steps then a fix-the-bug, a code tour, six guesses clear of the scored quiz, four myths) and plain extras (four learn titles that name the activities, two plain explore searches, two short doc labels). Reading prose, quizzes and exercises stay as they are. One batch per module, content build after each.

- [x] Batch 1 (iteration): `iterators-generators`, `generator-expressions`, `generators-yield`
- [x] Batch 2 (function tools): `decorators`, `context-managers`, `itertools-tools`
- [x] Batch 3 (classes): `dunder-methods`, `methods-class-static`, `encapsulation-property`
- [x] Batch 4 (safer code): `type-annotations`, `pattern-matching`, `assert-defensive`
- [x] Batch 5 (text and data): `regex-advanced`, `encodings-binary`, `data-pipeline`
- [x] Batch 6 (projects): `project-log-analyzer`, `project-caesar-cipher`, `project-password-generator`
- [x] Content build and lesson validation after the last batch
- [ ] Browser look at the reworked lessons (not run, owner rule)

## Found while working

- [ ] Local Run is broken: no `.env.local` sets `NEXT_PUBLIC_PYTHON_RUNNER_URL`, and `pnpm runner:dev` (port 8788) is not running. Owner action.

## Later (owner: "do later")

- [ ] Home page and other pages: copy and motion that motivate learning Python

## Wrap-up

- [x] docs/AGENT_LOG.md entry; results only in docs/TESTING_EVIDENCE.md
- [ ] Browser gates not run here (owner rule): `pnpm test:a11y`, `pnpm test:keyboard`, `pnpm test:mobile`, e2e
