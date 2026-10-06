# Architecture review against AGENTS.md invariants

Date: 2026-10-05. Branch: `codebase-architecture`. Scope: whole project. Report only; no source file was edited.
Method: static reads, `git grep`, and counting/diffing the JSON in `content/`. I did **not** run any test, build or verify gate; "confirmed in built chunks" means I searched the existing `.next/static/chunks` (build dated 2026-10-03, newer than the last `content/lessons` edit of 2026-09-28).

## Task list (repo rule: list first, tick as done)

- [x] Check app/runner origin split
- [x] Check `src/db/client.ts` driver boundary
- [x] Check `src/db/queries` domain ownership and shims
- [x] Check Server Actions
- [x] Trace the content pipeline end to end
- [x] Compare `content/lessons` vs `content/enriched`, and what the 61 views read
- [x] Write options and a recommendation
- [ ] Add a `docs/AGENT_LOG.md` entry for this session. **Not done**: you said report only. Say the word and I add it.

## Verdict

| Area | Result |
|---|---|
| App / runner origin split | Holds |
| Single driver boundary | Holds for the native binding; two documented side doors |
| Domain query modules | Eroded: about 100 raw-SQL call lines live in `src/lib`, `src/jobs`, API routes |
| Server Actions | Clean of raw SQL; the "known debt" note in CLAUDE.md is stale |
| Content pipeline | **Broken as a single source of truth**; also leaks answer keys past the stated boundary |

## Direct answer: one source of truth for lesson content

**Recommendation: `content/lessons/<id>.json` becomes the only source. Delete `content/enriched/`. Stop the 61 views importing that JSON directly; the server page passes them a projected, sanitized object.** Details and alternatives below.

### What is actually there

Four representations of one lesson, not two:

| Copy | Size | Read by | Verdict |
|---|---|---|---|
| `content/enriched/<id>.json` (72) | 2.8 MB | Only the migration script `apply-ladder-learning.ts` (and its siblings). No runtime or CI reader | Dead input |
| `content/lessons/<id>.json` (72), nested `enriched_content` | 4.1 MB | `content.mjs` and **all 61 views** | De facto canonical |
| Same file, root-level flat fields (`worked_examples`, `faq`, ...) | inside the above | `content.mjs` falls back to them; views read `lessonData.x \|\| enriched.x` | Pure duplicate: `worked_examples` is byte-identical to the nested copy in 72/72 files |
| `content/m1..m12.json` `blocks` (92 blocks in m1 lesson 1) | 2.0 MB | Bundled into `src/content/bundle.json`; rendered only by the generic path | For the 61 bespoke lessons these blocks are bundled and never rendered |

`enriched` vs `lessons` nested `enriched_content`: identical in 52 of 72 files. They differ only in `time_estimate_minutes` (20 files) and `concept_explanation` (19 files). I did not diff those 19 prose edits, so I cannot say which side is newer; both files carry the same 2026-09-28 mtime. Review them before deleting (step 1 below).

Pipeline today: `curriculum:ladder`, `merge:enriched`, `convert:blocks`, `titles:update` rewrite `content/lessons` and `m*.json` from the enriched inputs. They are one-shot migrations still wired in `package.json` that can overwrite hand edits.

### Why the views are the real problem, not the folder

All 61 views are `"use client"` and do `import lessonData from "../../../../content/lessons/<id>.json"`. Consequences:

1. **The curriculum answer-key boundary has a hole.** AGENTS.md says the public curriculum contains no questions, keys, exercises or solutions. The views ship the whole file to the browser: I found `"quiz_questions":[{... "answer":2, "explain":...}]` verbatim in `.next/static/chunks/09wspvbdgmivh.js`, and `test_cases` in 20 chunks. In the JSON, 50 of the 85 inline `quiz_questions` repeat the question text of the authoritative `content/quizzes` bank. Some `test_cases` may be legitimately projected exercise checks; the `quiz_questions` answer keys are the clear case.
2. **Neither guard sees it.** `script/verify-assessment-boundary.mjs` follows TS imports only and fails only on `src/content/index.ts`; a JSON import is invisible to it. `tests/security/answer-key-boundary.test.tsx` inspects serialized server props for one lesson (`what-is-python`); data inside a client chunk is out of its reach.
3. **Sanitization is bypassed.** `content.mjs` sanitizes lesson HTML at build time "so the bundle ... cannot carry active content". 24 views render raw JSON strings through `dangerouslySetInnerHTML` (for example `quiz.q`, `lessonData.exercise.prompt`). Content is authored, so this is hardening, not a live exploit.
4. **Double shipping.** The same prose sits in the server bundle (3.7 MB `bundle.json`) and again in client chunks.

Note: you said 60 views; the code has 61 view files and 61 entries in `BESPOKE_VIEWS`. The 11 lessons without a bespoke view: `generator-expressions` and the ten `project-*` lessons; they use `EnrichedLessonView` or `Blocks`.

### Options

| | A. `lessons` canonical, views fed by server props (**recommended**) | B. `lessons` canonical, views keep importing JSON | C. Views become canonical (content in TSX) | D. Keep both dirs, add a CI sync check |
|---|---|---|---|---|
| Copies after | 1 JSON per lesson (nested form only) | 1 JSON | TSX only for 61, JSON for 11 | 2, forced equal |
| Fixes answer-key leak | Yes: the projection decides what leaves the server | No | Partly: solutions would be hard-coded in TSX instead | No |
| Fixes sanitize bypass | Yes: views get `concept_html`-style sanitized fields | No | No | No |
| Views kept | Yes, all 61 | Yes | Yes | Yes |
| Effort | Medium: touch 61 views (mechanical prop swap) plus projection and a guard test | Low | Very high; 87k lines of view code become the data store; quizzes, reference and search lose their feed | Low |
| Main risk | The bundled `enriched` shape is a subset; views also read `learning_objectives`, `why_this_matters`, `summary_next_steps`, `cheat_sheet_reference`, `quiz_questions`. The projection must grow to cover them | Leak and double shipping stay | Cannot be validated or searched by script; a typo is a runtime bug | Keeps two files to review for every edit, and the leak |

Why not C: you decided to keep the views, and 87,088 lines of TSX cannot be linted for content correctness the way JSON can. Why not D: it only makes the duplicate cheaper to carry.

### Migration order for A (each step is independently shippable)

1. Diff the 19 `concept_explanation` and 20 `time_estimate_minutes` mismatches; keep whichever is right in `content/lessons`.
2. Delete `content/enriched/`, `data/curriculum/enriched/`, the four migration scripts, `titles-map.ts` and their package.json entries (the ponytail review already proposed this).
3. Drop the root-level flat duplicates from `content/lessons` and the `|| rawLesson.x` fallbacks in `content.mjs:143` onward. Verify with a before/after diff of `bundle.json`.
4. Extend the bundled `enriched` projection to the fields the views use. Server `page.tsx` passes it as a prop; views stop importing JSON. Keep answers and `test_cases` out; exercises go through the existing `clientExercise` projection.
5. Teach `verify-assessment-boundary.mjs` to fail on any `content/*.json` import from a `"use client"` graph, and add a build-output check for answer-key shapes in `.next/static`. Without this the hole reopens.
6. Stop bundling `m*.json` `blocks` for lessons that have a bespoke view (about 2 MB less in `bundle.json`), or move the blocks of the 11 non-bespoke lessons into their lesson JSON and retire the `m*.json` lesson bodies. Lower priority; owner decision.

Cost of A: a few days of mechanical work and one behavior risk (quiz boosters that today show answers client-side must move to a server check or be dropped). Cost of not doing it: you keep an answer-key leak that your own invariants say does not exist.

## App / runner split: holds

- `runner/` has no imports from `src/` or `@/` (grep clean), and `runner/wrangler.jsonc` declares only an `ASSETS` binding and `RUNNER_ALLOWED_ORIGINS`; no D1, no R2.
- Prod runner is `runner.mahadi.net`, a distinct origin from `pylabs.mahadi.net`; staging and local env blocks list their own allowed origins.
- Watch item: the postMessage protocol exists twice (`runner/src/protocol.ts`, `src/lib/python-worker-bridge.ts`) by design, with no shared file. Drift is only caught by `pnpm test:runner` (browser), which I did not run.

## Driver boundary: holds, with two side doors

- No `better-sqlite3` import outside `src/db`; `env.DB` appears only in `src/db/database-session.ts` and the client; R2 `getCloudflareContext` only in `src/lib/storage.ts:186` (the R2 binding, not D1).
- Door 1: `src/db/database-session.ts` (117 lines) wraps the native read binding itself, beside `client.ts`. AGENTS.md says `client.ts` is the only place; document the pair or fold the session into it.
- Door 2: `src/jobs/privacy-retention.ts` accepts an injected `db.prepare(...)` for scheduled events outside Next context. Justified in the file, but it is a second SQL path that skips the affected-row normalization.

## Domain query modules: eroded

- Raw `rawGet/rawAll/rawRun/rawBatch/runAtomic` lines outside `src/db`: `lib/xp/service.ts` 20, `lib/assessment.ts` 13, `api/health` 12, `jobs/orphan-cleanup.ts` 12, `lib/auth-security.ts` 9, `lib/storage-accounting.ts` 8, `jobs/update-summaries.ts` 7, `lib/operational-metrics.ts` 5, `lib/rate-limit.ts` 4, others 2-3. About 100 lines in 13 files.
- They do use the one driver, so the boundary holds, but XP, assessment, rate limit and session decisions (the "primary path" rules) are defined in `src/lib`, not in the domain that owns the data. CLAUDE.md says a new query belongs in the owning domain.
- AGENTS.md names a `feedback` domain; `src/db/queries/` has none. The feedback SQL sits in `jobs/privacy-retention.ts`. `src/db/summary-queries.ts` also sits outside the folder.
- Shims: `src/lib/queries.ts`, `src/db/queries.ts`, `queries/index.ts`. Only 2 files still import the legacy paths; delete the two shims and point those two callers at domain modules.
- Suggested order: move `xp/service` and `assessment` SQL first (they own award and finalization decisions), leave `health` and the two jobs as operational code.

## Server Actions: clean

`src/app/actions/*` contains no raw SQL helpers (only `feedback.ts` touches `getDb`). CLAUDE.md still says "a few admin/auth actions still do — known debt"; that note is out of date, or the debt moved into `src/lib`. Fix whichever is wrong.

## Content pipeline, beyond the duplicate

- `content.mjs` runs on `predev`/`prebuild`, which is correct. `content/validate_content.py` covers quiz banks and reference entries only and is not wired into `package.json` or CI; lesson JSON has no schema validation at all.
- The three-tier read in `content.mjs` (`ec.x || rawLesson.x || default`) hides shape drift: a misnamed field silently becomes an empty section.
- `practice.json`, `practice2.json`, `practice3.json` are merged by a hard-coded list; the ponytail review already flagged this.

## Priority

1. Close the client-chunk answer-key hole (steps 4-5 above). This is the only finding that contradicts a stated security invariant.
2. Single-source lessons (steps 1-3).
3. Move XP/assessment SQL into domain modules; delete the shims.
4. Add schema validation for lesson JSON to CI.
5. Update CLAUDE.md where it is stale (actions debt, view count 61).

## Not verified

I did not run `pnpm verify`, tests, `build:cf`, or the browser gates. I did not open the `.next` build in a browser or count which chunk each lesson ships in. Hosted capacity, accessibility and real answer exposure at runtime are outside what a static review proves.
