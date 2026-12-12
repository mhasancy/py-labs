# PyLabs content spec (v3)

All content lives in `/home/user/workspace/pylabs-app/content/`.

- `m1.json` … `m12.json`, course modules: module metadata (`id`, `course`, `title`, `blurb`) and the ordered list of lesson ids, nothing else.
- `lessons/<lessonId>.json`, the single source for each lesson: `id`, `title`, `summary`, `minutes`, optional `exercise`, and the lesson content (`enriched_content` plus any extra authored sections).
- Optional `labTasks[]` in a lesson file: the lesson's Lab, ordered easy to hard (target 6 to 8 per lesson, at most 12). Each task has `id` (slug), `kind`, `title`, `prompt` (HTML), `starter`, `hints[]` and, by kind: `write`, `complete`, `fix`, `challenge` add `solution`, `expectedOutput` and optional `tests` (asserts run with `OUTPUT` and `LINES`); `refactor` adds the same plus `rule` (words) and `requires`/`forbids` (regular expressions the solution must and must not match, comments ignored); `predict` puts the program in `starter` and what it prints in `expectedOutput` (no `solution`); `trace` puts the program in `starter` and `trace: { columns, rows }` (variable names, then one row of Python reprs each time those values change, once all exist; no `expectedOutput`). Shapes are checked by `script/content/lab-tasks.mjs` during `pnpm content`; `pnpm validate:labs` runs every task on CPython in its own empty temporary folder (like the browser runner's fresh interpreter, so a file task must create any file it reads), and `node script/validate-labs.mjs --print-trace <lessonId> <taskId>` prints a trace table while authoring.
- Optional hands-on `activities` in `enriched_content` (2026-11-27, owner request: Foundations learners start around grade 6, so lessons lead with doing). An ordered list; each entry renders as its own section before the reading notes, and a lesson with activities folds `concept_explanation` behind a "Read the notes" toggle and keeps the jump bar to the activities, Notes and Takeaways. Every entry has `type`, `id` (kebab-case, unique, the section anchor), `nav` (jump-bar label, at most 16 characters), `title` and optional `intro`. Types:
  - `cards`: `cards[]` of `{ title, body, icon?, tag? }` (1 to 8), optional `more: { title, intro?, cards[] }` for a second row of compact tiles in the same section (a tile's `tag` shows under its text, for example the tools it names). `icon` is one of the names in `script/content/activities.mjs` `ACTIVITY_ICONS`.
  - `anatomy`: `code`, optional `output`, `parts[]` of `{ text, kind?, label?, note? }`. The parts' `text`, joined, must equal `code`; a part with a `label` (short, shown under the token) needs a `note` and is tappable. `kind` picks the syntax colour: `builtin`, `keyword`, `string`, `number`, `operator`, `punctuation`, `name`, `comment`.
  - `playground`: optional `tip`, `presets[]` of `{ label, icon?, about, code, task, tip?, expect?, fixed? }` (1 to 6). Each preset opens a runnable editor with a "Your turn" task. A "Fix the bug" preset must have `expect` (what the fixed program prints) and `fixed` (the fixed program). Its `code` must fail as written, and `fixed` must print `expect` exactly; `pnpm validate:lessons` checks both. Keep the output the same for every reasonable fix (print a length or a fixed fact rather than a random value or a free choice), and say the exact value in the task when the fix needs one. `fixed` never reaches the browser; a Run that prints `expect` shows "Fixed it! That is exactly what Python wanted." and a link to the Lab.
  - `robot`: `size` (3 to 7, default 5), `maxSteps` (default 12), `levels[]` of `{ title, goal: [column, row], walls?: [[column, row]], hint }` (1 to 5). The robot starts at [0, 0] facing right. Check by hand that each level is solvable within `maxSteps`.
  - `tour`: `code`, `steps[]` of `{ line (1-based), note, output?, vars? }`. `output` is what that line prints; `vars` maps each name to its Python repr after the line (a full snapshot, strings only). The step outputs, joined by newlines, must be exactly what `code` prints.
  - `turtle`: `shapes[]` of `{ label, move: "forward" | "circle" | "square", repeat (1 to 36), size (10 to 160), turn (0 to 180) }`, optional `challenges[]` of `{ text, move, repeat, turn }` met when the sliders match. The drawing is simulated in the page; real turtle opens its own window.
  - `compare`: `python`, `pythonNote`, `tabs[]` of `{ name, badge, code, note }` (1 to 4).
  - `guess`: `questions[]` of `{ q, code?, options (2 to 4), answer (index), explain }` (1 to 8). Answers are public, unscored practice, so a question may not repeat the prompt or any code of a scored quiz question (the build fails if it does).
  - `myths`: `myths[]` of `{ myth, truth }` (1 to 6), tap to flip.
  - `diagram` (WI-6): a boxes-and-arrows picture drawn as inline SVG in the design tokens, so it follows both themes and fits a 390px phone in two columns. `alt` (at least 40 characters, the full text alternative, read by screen readers and shown under "Read as text"), `boxes[]` of `{ id, label, col (0 to 2), row (0 to 7), shape?, code? }` (2 to 12, labels at most 18 characters, one box a cell; `shape` is `box` (default), `decision` (diamond), `pill` (start or end) or `value` (dashed, a value in memory); `code: true` sets the label in the code face), `arrows[]` of `{ from, to, label?, side? }` (at least 1, labels at most 14 characters; `side: "left"` or `"right"` routes the arrow along that side, for a loop back or a jump over a box) and `steps[]` of `{ note, focus[] }` (1 to 8; `focus` names box ids and arrows as `from>to`, which Back, Next and the arrow keys light up). Keep most diagrams to two columns. `tests/diagram-activity.test.tsx` fails if any label sits on a box, a line or another label, or a line runs through a box it does not join, so check the layout with that test while authoring.
  - The jump bar ticks each finished activity and counts them (kept in the browser only). Robot levels earn 1 to 3 stars against the fewest possible moves; `tests/lesson-body.test.tsx` checks every authored level is solvable within `maxSteps`.
  - Shapes are checked by `pnpm content` (`script/content/activities.mjs`); `pnpm validate:lessons` runs every `tour` and every `anatomy` with an `output` on CPython. Activity text is not counted as lesson prose. No `input()`, no emoji, no em dash.
- Optional Bangla notes in `enriched_content` (WI-8, 2026-12-12): `why_this_matters_bn` (a string) and `key_takeaways_bn` (1 to 8 lines), with `bn_checked` set to `true` only once the owner has written or checked them. A "বাংলা" toggle under the lesson head shows the "why it matters" note there and the takeaways under the English takeaways; the choice is kept in the browser (localStorage), with no account change. Bangla script only: Latin letters only inside backtick code spans, no em dash, no emoji, checked by `pnpm content` (`script/content/bangla.mjs`). A production build leaves out every note with `bn_checked: false`; a staging build with `BANGLA_DRAFTS=true` keeps them and labels each one as a draft. The source fields never reach the public lesson JSON. Never add a machine translation the owner has not checked. The site fonts are latin subsets, so Bangla text uses the reader's system Bangla font (owner choice, 2026-12-12: no Bangla web font, so phones in Bangladesh use the Noto Sans Bengali they already have and no page grows).
- Every lesson also gets generic interactivity with no extra content: concept code blocks are runnable, worked examples (one at a time, with Next) ask for a prediction first, pitfalls (one at a time) run their buggy code and hide the fix behind a reveal, FAQ answers open on click, and key takeaways are a tick list kept in the browser.
- `cheatsheets.json`, per-module cheat sheets (existing).
- `quizzes/<lessonId>.json`, NEW expanded quiz banks, one file per lesson.
- `reference/<category>.json`, NEW Python reference library.
- `lesson-extras.json`, per lesson id: `learn` (4 short header titles), `explore` (`{ query, desc }` web searches) and `docs` (`{ label, url }` official documentation). Shown by the shared lesson header and end-of-lesson block.
- `course-plan.json`, per new course: the `lessons` and `projects` it will hold, `merges` (survivor to absorbed lesson ids) and the prose `budget`. Read only by `pnpm validate:lessons`; modules still decide which course serves a lesson.

### Lesson budget (course-plan lessons)

Every lesson and project listed in `course-plan.json` follows the budget in `docs/THREE_COURSE_PLAN.md` section 4, enforced by `pnpm validate:lessons` (`script/validate-lessons.mjs`):

- `enriched_content` with `learning_objectives`, `why_this_matters`, one `concept_explanation` (markdown, `##` title and `###` subsections, code in fenced blocks), `syntax_reference`, exactly 2 `worked_examples`, 3 `common_pitfalls`, 1 relatable `real_world_examples` entry, `key_takeaways`, `faq`, `summary_next_steps`. No `industry_case_study`, guided `exercises`, `practice_tasks`, booster questions or deep-dive fields: the Lab and the quiz replace in-lesson practice.
- Prose is 1,200 to 1,800 words in Foundations, 1,200 to 2,000 in Practical Python and 1,200 to 2,500 in Python in Depth (owner decisions 2026-11-26); each course's `budget` in `course-plan.json` holds its limits. Code, outputs, titles and the syntax reference do not count. `minutes`, `readingTime` and `time_estimate_minutes` are equal and within 25% of words / 150.
- No Level 3 tier, no emoji, no em dash.
- Worked and real-world examples must run without `input()` and print their stated `output` exactly; the gate runs them. Every runnable block in `concept_explanation` (fence ` ```python `, ` ```py ` or no language) becomes a "Try it" card, and each Run starts a fresh interpreter in an empty folder, so each block must run on its own: repeat the import, variable, class or file it needs. Use ` ```text ` for code that is not a whole program (a method to add to a class, a second file, an endless loop). A block that raises an error on purpose starts with `# This raises ValueError on purpose.` (the real exception name). A block may use `input()`; the page asks for the typed lines. `pnpm validate:lessons` runs every such block, and every playground preset except "Fix the bug", on CPython.
- A project lesson ends its `concept_explanation` with `### The whole program`: a one-line intro (what to type in the input box, if anything) and one runnable block with the finished program, so the learner sees every step working together. `tests/project-programs.test.ts` checks the shape; the gate above runs the block.
- Worked and real-world examples must run without `input()` and print their stated `output` exactly; the gate runs them. Code inside `concept_explanation` is not run and may use `input()`.
- A worked example may add `"stepThrough": true` to offer Step through under its code (WI-20). Only `true` is allowed, the code may have at most 60 lines, and the owner chooses which examples get it. The owner chose the loop and function lessons of Foundations: the first worked example of `for-loop`, `while-break-continue`, `functions`, `function-arguments` and `recursion`.
- A merge survivor teaches the absorbed lesson's topic; the absorbed lesson file stays unchanged until the restructure.
- The Lab has 6 to 8 tasks with every kind at least once and the `challenge` last; the quiz has exactly 12 questions with every kind, at least 3 `predict-output`, and 5 easy, 5 medium and 2 hard.
- Labs and quiz code avoid `input()`: give the typed answer in a variable instead. Never print a set of strings, whose order changes between runs; print `sorted(...)`.

Audience: absolute beginners. Tone: plain, warm, concrete. British/American neutral English.
Lesson and module further-reading links are curated in `related-references.json`. Each value
is an id from PyLabs's own `reference/<category>.json` library, so lesson links and the
dedicated `/reference` area always share one source of truth. No emojis. Straight quotes only
in prose; code is verbatim Python.

Python target: **CPython 3.12 semantics** (the browser runtime is Pyodide 3.12). Do NOT use
3.13+ only syntax/APIs. Avoid anything needing the network, the filesystem outside `/tmp`,
`input()` in reference examples, randomness without a seed, or timing/locale-dependent output.

---

## 1. Quiz banks`quizzes/<lessonId>.json`

One file per lesson id (ids listed by module below). Shape:

```json
{
  "lessonId": "for-loop",
  "questions": [
    {
      "id": "for-loop-q1",
      "q": "What does range(3) produce?",
      "options": ["0 1 2", "1 2 3", "0 1 2 3", "nothing"],
      "answer": 0,
      "explain": "range(3) counts from 0 up to but not including 3.",
      "difficulty": "easy",
      "kind": "concept"
    }
  ]
}
```

Rules:

- **10 to 40 questions per lesson.** Course-plan lessons have exactly 12, at least one of each
  kind (owner decision 2026-11-25 for Foundations); other legacy banks still have 15.
  `quizzes/<lessonId>.json` is the only scored quiz source; lesson files carry no `quiz` array.
- `id`: starts with the lesson id, `"<lessonId>-q<N>"`, unique across the whole app.
- `explain`: 1-2 sentences saying WHY, not just restating the answer.
- `difficulty`: `"easy"` | `"medium"` | `"hard"`. Per course-plan lesson: 5 easy, 5 medium, 2 hard.
- Every question has `id`, `q`, `explain`, `difficulty`, `kind` and only the fields its kind
  lists below; the content build (`script/content/quiz-questions.mjs`) fails on anything else.
- Questions must only use ideas already taught in that lesson or earlier lessons.

Kinds and their fields:

| `kind` | Fields | Rules |
|---|---|---|
| `concept` (what/why), `predict-output` (given code, what prints), `spot-the-bug` (which line or choice is wrong), `syntax` (which snippet is valid) | `options`, `answer` (0-based index) | 4 plausible options (2 to 6 accepted), no duplicates, no "all of the above", no option obviously longer than the rest. Spread correct answers across positions. Per lesson at least 3 `predict-output` and 1 `spot-the-bug`. |
| `true-false` | `answer` (`true` or `false`) | `q` is one statement. No `options`: the UI shows True and False. |
| `multi-select` | `options` (3 to 8), `answer` (ascending indexes) | At least one correct option and never all of them. Graded as the exact set. |
| `fill-blank` | `code` with exactly one `____`, `answer` (accepted tokens), `output` | Each accepted token, put in the blank, makes `code` print `output`. Tokens are one line with no surrounding spaces; the learner's answer is trimmed, nothing else, so case and inner spaces count. |
| `order-lines` | `lines` (3 to 12, in the correct order), `output` | Lines are unique (indentation is part of a line) and, in order, print `output`. The UI shuffles them; check that no other order also prints `output`. |
| `match-output` | `pairs` (2 to 6 `{ "code", "output" }`) | Each snippet prints its own output; outputs and snippets are unique. |

Examples (one per new kind) are in `quizzes/for-loop.json`, questions q16 to q20.

- For `predict-output`, put the code inline in `q` using this exact HTML form:
  `"What does this print?<pre>x = [1, 2, 3]\nprint(len(x))</pre>"``<pre>` only, no other tags,
  real newlines inside the string.
- **Every `predict-output`, `fill-blank`, `order-lines` and `match-output` answer MUST come from
  running the code with real Python.** `pnpm validate:quiz` (`script/validate-quiz.mjs`, also in
  `pnpm verify`) runs each one on CPython and fails on any mismatch. A predict-output option may
  name an exception the code raises (for example `TypeError`).

## 2. Reference library`reference/<category>.json`

Categories and filenames:

| file            | category label     |
| --------------- | ------------------ |
| `builtin.json`  | Built-in Functions |
| `list.json`     | List Methods       |
| `dict.json`     | Dictionary Methods |
| `string.json`   | String Methods     |
| `set.json`      | Set Methods        |
| `tuple.json`    | Tuple Methods      |
| `file.json`     | File Methods       |

Shape:

```json
{
  "category": "list",
  "label": "List Methods",
  "blurb": "One-line description of the group.",
  "entries": [
    {
      "id": "list-append",
      "name": "append()",
      "signature": "list.append(item)",
      "summary": "Add one item to the end of a list.",
      "description": "<p>HTML, 1-3 short paragraphs. Use <code>…</code> for code words.</p>",
      "params": [{ "name": "item", "desc": "Any value to add to the end of the list." }],
      "returns": "None, the list is changed in place.",
      "example": "numbers = [1, 2]\nnumbers.append(3)\nprint(numbers)\n",
      "output": "[1, 2, 3]",
      "example2": "optional second snippet, same rules",
      "output2": "…",
      "notes": ["Short gotchas or tips, 0-3 items."],
      "related": ["list-extend", "list-insert"]
    }
  ]
}
```

Rules:

- `id`: `"<category>-<methodname>"` lowercase, e.g. `builtin-abs`, `string-startswith`.
- `name`: method/function name with `()`.
- `signature`: realistic call signature; for methods use the receiver type, e.g. `str.split(sep=None, maxsplit=-1)`.
- `example` MUST be runnable stand-alone and its `output` MUST be the exact stdout produced by
  real Python (verify by running it, no guessing, trailing newline stripped).
- Examples are short (2-6 lines), use `print()` so there is visible output, and are beginner-legible.
- `related`: 2-4 ids that exist somewhere in the reference (any category).
- Entries in a file must be sorted alphabetically by `name`.

## 3. Validation

`pnpm content` checks every quiz question's shape; `pnpm validate:quiz` runs the code in quiz
questions, `pnpm validate:labs` the Lab tasks and `pnpm validate:lessons` the lesson budget and
examples of every course-plan lesson. `python3 content/validate_content.py` checks
reference files and the choice questions (counts, ids, option counts, answer index spread, and
re-runs every snippet and compares real stdout to the declared output). Run them and fix
everything they report before finishing.
