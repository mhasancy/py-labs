# PyLabs content spec (v3)

All content lives in `/home/user/workspace/pylabs-app/content/`.

- `m1.json` … `m12.json`, course modules: module metadata (`id`, `course`, `title`, `blurb`) and the ordered list of lesson ids, nothing else.
- `lessons/<lessonId>.json`, the single source for each lesson: `id`, `title`, `summary`, `minutes`, optional `exercise`, and the lesson content (`enriched_content` plus any extra authored sections).
- Optional `labTasks[]` in a lesson file: the lesson's Lab, ordered easy to hard (target 6 to 8 per lesson, at most 12). Each task has `id` (slug), `kind`, `title`, `prompt` (HTML), `starter`, `hints[]` and, by kind: `write`, `complete`, `fix`, `challenge` add `solution`, `expectedOutput` and optional `tests` (asserts run with `OUTPUT` and `LINES`); `refactor` adds the same plus `rule` (words) and `requires`/`forbids` (regular expressions the solution must and must not match, comments ignored); `predict` puts the program in `starter` and what it prints in `expectedOutput` (no `solution`); `trace` puts the program in `starter` and `trace: { columns, rows }` (variable names, then one row of Python reprs each time those values change, once all exist; no `expectedOutput`). Shapes are checked by `script/content/lab-tasks.mjs` during `pnpm content`; `pnpm validate:labs` runs every task on CPython, and `node script/validate-labs.mjs --print-trace <lessonId> <taskId>` prints a trace table while authoring.
- `cheatsheets.json`, per-module cheat sheets (existing).
- `quizzes/<lessonId>.json`, NEW expanded quiz banks, one file per lesson.
- `reference/<category>.json`, NEW Python reference library.
- `lesson-extras.json`, per lesson id: `learn` (4 short header titles), `explore` (`{ query, desc }` web searches) and `docs` (`{ label, url }` official documentation). Shown by the shared lesson header and end-of-lesson block.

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

- **Exactly 10 questions per lesson.** `quizzes/<lessonId>.json` is the only scored quiz source;
  lesson files carry no `quiz` array.
- `id`: `"<lessonId>-q<N>"`, N = 1..10, unique across the whole app.
- `options`: exactly 4 strings, all plausible, no "all of the above", no duplicated options,
  no option that is obviously longer/more detailed than the rest (that leaks the answer).
- `answer`: 0-based index. **Spread correct answers across all four positions**, roughly
  2-3 questions per index across the 10.
- `explain`: 1-2 sentences saying WHY, not just restating the answer.
- `difficulty`: `"easy"` | `"medium"` | `"hard"`. Per lesson: 4 easy, 4 medium, 2 hard.
- `kind`: `"concept"` (what/why) | `"predict-output"` (given code, what prints) |
  `"spot-the-bug"` (which line/choice is wrong) | `"syntax"` (which snippet is valid).
  Per lesson include at least 3 `predict-output` and at least 1 `spot-the-bug`.
- For `predict-output`, put the code inline in `q` using this exact HTML form:
  `"What does this print?<pre>x = [1, 2, 3]\nprint(len(x))</pre>"``<pre>` only, no other tags,
  real newlines inside the string.
- **Every `predict-output` question MUST be verified by running the snippet with real Python**
  (`python3`) and checking the correct option matches the real output exactly.
- Questions must only use ideas already taught in that lesson or earlier lessons.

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

`python3 /home/user/workspace/pylabs-app/content/validate_content.py` checks quizzes and
reference files (counts, ids, option counts, answer index spread, and re-runs every snippet and
compares real stdout to the declared output). Run it and fix everything it reports before finishing.
