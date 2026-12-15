# Data and databases module: content plan (plan V16)

Status: **approved by the owner on 2026-12-15 (F1 to F5 as proposed).** Written on branch `claude/data-module`, cut from `claude/testing-module` (PR 139) because the module numbering builds on it.

Read with: `content/CONTENT_SPEC.md`, `content/course-plan.json`, and the model for this plan, `2026-12-15-testing-tidy-code-module-content-plan.md`.

## Spike result (run 2026-12-15, Node, pinned Pyodide v314.0.5)

| Library | Result | What it costs |
|---|---|---|
| `sqlite3` | Works from the standard library already shipped: `connect(":memory:")`, create, insert, select all ran (SQLite 3.39.0). | Nothing. No new asset. |
| NumPy 2.4.6 | The wheel is in the pinned lock file but is **not** among the self-hosted files, so Pyodide fetched it from the public jsDelivr CDN. That is not allowed in production (the runner must not reach outside its origin). | One wheel to self-host, hash and license-check through `runner/pyodide-manifest.json` and `runner/script/install-assets.mjs`. |
| Matplotlib 3.10.8 | The lock file lists it with 10 dependencies (contourpy, cycler, fonttools, kiwisolver, numpy, packaging, pillow, pyparsing, python-dateutil, pytz, six). None is self-hosted. The runner returns **text only**, so a chart has nowhere to appear. | About a dozen wheels to host, plus a new, bounded image channel in the runner protocol (a security-reviewed change to the iframe messages). |

Not measured here: the exact wheel sizes (the lock file records none), browser load time, memory use, and whether the sandboxed runner can load wheels under the current CSP. Those need to be measured before NumPy ships.

## Owner decisions this plan needs

| # | Question | Proposal |
|---|---|---|
| F1 | Which course and where? | **Practical Python, new module after Testing and tidy code (m22) and before the projects module (m23).** Needs functions, loops, lists and dicts only. |
| F2 | Matplotlib? | **Not in this module.** It needs about a dozen hosted wheels and a new image output path in the runner. Ship `sqlite3` and NumPy first; open Matplotlib as its own plan (V16b) with the runner change reviewed on its own. Learners get a plain-text bar chart lesson in the meantime. |
| F3 | Self-host the NumPy wheel? | **Yes, as the first step after approval:** add the wheel to the manifest with its hash and license, rebuild, check the runner CSP, and record load time. If it cannot load in the sandbox, the NumPy lessons wait and the module ships with the other lessons. |
| F4 | Does the Practical final exam and certificate cover the module? | **No for now** (`inCertificate: false`), same stance as the last two modules. |
| F5 | Names | Module title "Data and databases", id `data-databases`. |

## Module

- **id** `data-databases`, file `content/m23.json` (the projects module moves to `m24.json`), course `practical-python-v1`, blurb: "Keep data in a small database and do sums on whole lists of numbers at once."
- **Lessons, in order:**
  1. `sqlite-first-database`: `connect(":memory:")`, `execute`, `CREATE TABLE`, `INSERT`, `SELECT`, `fetchall`.
  2. `sqlite-questions`: `WHERE`, `ORDER BY`, `COUNT` and `SUM`, `?` placeholders (never build SQL by joining strings).
  3. `text-bar-chart`: turn a list of counts into a bar chart made of characters, with `"#" * n` and `str.ljust`. No library.
  4. `numpy-first-array`: `np.array`, `shape`, `dtype`, indexing and slicing. *Waits on F3.*
  5. `numpy-whole-array-math`: arithmetic on a whole array, `sum`, `mean`, `max`, a comparison that picks items. *Waits on F3.*
- **Budget for each lesson** (Practical Python rules, `node script/validate-lessons.mjs`): the prose range for the course; one `concept_explanation`; exactly 2 worked examples; 3 common pitfalls; 1 real-world example; key takeaways; FAQ. No `input()` in examples. Databases are always in memory, so nothing touches a disk and every run starts clean.
- **Quiz for each lesson:** a bank of 18 (7 easy, 8 medium, 3 hard; every kind at least once; at least 3 `predict-output`); an attempt draws 12. Every code answer is run in real CPython (with NumPy installed for lessons 4 and 5, version 2.4.6, to match the runner).
- **Lab for each lesson:** 8 tasks: `write`, `complete`, `fix`, `predict`, `trace`, `trace`, `refactor`, `challenge` last. Rows are always read with `ORDER BY`, because row order without it is not promised. NumPy prints avoid array reprs that change between versions: use `.tolist()` or `int(...)`.
- **Also:** a cheat sheet card, further reading (PyLabs references, cheat sheets and projects first, at most one python.org link), search titles, a What's new item, and updated counts in `llms.txt` and the tests that pin them, as in V15.

## Safety notes

- `sqlite3` lessons teach `?` placeholders from the first query and show the string-joining form only as a pitfall, never as working code.
- Nothing here adds XP, a progression lock, a migration, or a request from a Run.
- The NumPy wheel changes the runner's pinned assets, so it is a deploy of the runner Worker. That is a separate owner action after merge.

## Task list

- [x] Owner approves F1 to F5 (or changes them)
- [x] Self-host the NumPy wheel, measure, record in `docs/TESTING_EVIDENCE.md` (F3): 2,918,760 bytes, hash from the lock file; loads in about 0.3 s from local files in Node. Browser download time on a slow connection is not measured.
- [x] Lessons 1 to 3 (no NumPy needed), then 4 and 5 if F3 passes
- [x] Cheat sheet, Labs, references, titles, counts, What's new
- [x] PR, with the not-run list (PR 140, merged)
