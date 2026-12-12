# Content and learning engine

The source of curriculum truth is `content/`; `pnpm content` compiles it to `src/content/bundle.json` and typed accessors. Current inventory is 18 modules, 60 lessons, 720 quiz questions, 167 exercises (60 lesson exercises and 107 Module Lab exercises), 420 Lab tasks, 171 reference entries and 18 cheat sheets with 229 rows. Treat `STATS` in the compiled bundle as authoritative when content changes.

Reference links (WI-26, `script/content/reference-links.mjs`): the build lists under each reference entry up to six lessons whose code uses it (`usedIn`, shown as "Used in these lessons" on the entry page) and links the first inline-code mention of an entry once per section of lesson text and cheat sheet notes. Matching reads code only (string contents and comments removed), as whole names; a method that several types share (`count`, `pop`) or that other objects commonly have (`close`, `get`, `join`) counts only with evidence of the type (`str.count`, a string literal receiver, or a variable assigned from a literal or constructor in the same code). Module functions with a method's name (`re.split`, `os.path.join`) never link. The build fails on any `/reference/...` link in a generated file that names no entry.

## Course plan and lesson budget (P8)

`content/course-plan.json` lists the lessons each course holds, its projects, its merges and its prose budget. The 2.0 restructure (owner decision 2026-11-27) gave each course six modules (`content/m1.json` to `m18.json`, in course order) and deleted the old course with its 8 merged-away lessons and the 4 lessons outside the plan (`introspection`, `map-filter-reduce`, `math-statistics`, `project-credit-card`). The build checks that every course's modules serve exactly its planned lessons and projects and that no merged-away id is served, and writes the merges to `bundle.json` as `aliases`. A completion stored under a merged-away id counts for its survivor in `progressSnapshot`, `isLessonCompleted`, `lessonsAndQuizzesComplete` and certificate issuance: progress and unlocks only, never XP, and quiz attempts are not aliased. The old lesson and quiz URLs redirect permanently to the survivor (`next.config.ts`). `pnpm validate:lessons` reads the plan for the budget.

`script/validate-lessons.mjs` (`pnpm validate:lessons`, also in `pnpm verify`) fails a course-plan lesson that breaks the budget in `docs/THREE_COURSE_PLAN.md` section 4: 1,200 to 1,800 prose words for Foundations, 1,200 to 2,000 for Practical Python and 1,200 to 2,500 for Python in Depth (code, outputs and the syntax reference do not count); one concept section, 2 worked examples, 3 pitfalls and 1 real-world example; no case study, guided exercises, in-lesson tasks, booster questions or deep-dive fields; no Level 3 tier; `minutes`, `readingTime` and `time_estimate_minutes` equal and within 25% of words / 150; no emoji or em dash. It also checks the targets of sections 7 and 8: 6 to 8 Lab tasks with every kind and the challenge last, and 12 quiz questions with every kind, at least 3 predict-output, 5 easy / 5 medium / 2 hard. Every worked and real-world example runs on CPython and must print its stated output. All 20 Foundations lessons and 3 projects, and all 16 Practical Python lessons and 3 projects (P9, `datetime-parsing` merged into `datetime-dates`), and all 15 Python in Depth lessons and 3 projects (P10), pass; each has 7 Lab tasks (one per kind) and 12 questions.

The placement exam (`/quizzes/[course]/placement-exam`, P9) is an optional skill check on a course before the one that builds on it (Foundations before Practical Python). Every course is open, so a verified pass of 80% on the `scope='final'` attempt `<courseId>:placement` unlocks nothing. Its questions are sampled from the tested course's modules; it has no lesson gates, earns no XP, never issues a certificate and can be started once every 24 hours. The page is a 404 for unknown, unreleased and legacy ids and for a course nothing requires, so it stays unreachable until the restructure releases the courses. A locked course page links to its prerequisite's placement exam.

## Lesson completion without study timers

Interactive lesson pages save completion when a signed-in learner selects **Mark lesson complete**. Reading time and other active devices do not delay that control. The content-only First Program lesson completes through its passing lesson quiz. Replays do not issue another lesson-completion award. Module Labs and exams still require their existing completion and verified-quiz prerequisites on primary; the removed administrator timer waiver no longer bypasses them.

Migration `0029_drop_study_timers.sql` removes the timer tables. It leaves existing XP events, XP totals and lesson progress intact. The historical `lesson_timer` event name remains solely for award deduplication. Export timer tables before an approved rollout if they need to be retained. No hosted migration is part of source validation.

## Lesson renderer

Every lesson page renders through one component, `LessonBody` in `src/components/lesson/lesson-body.tsx`, fed the public lesson content (`enriched`). It shows only the sections the lesson has, in this order: concept, syntax, worked examples, pitfalls, real world, case study, guided labs, practice tasks, check yourself, takeaways, common questions, deep dive. The reading sections (`reading.tsx`) are server components. Only guided labs and practice tasks (`labs.tsx`) and the unscored check-yourself questions (`self-check.tsx`) run on the client. Hints, solutions, expected output and practice answers are never in the props. They are fetched by path through `revealLessonSecret` (`use-lesson-secrets.ts`) after sign-in, and the reveal allowlist never includes a scored quiz key. `tests/lesson-body.test.tsx` server-renders all 60 lessons and checks their sections and that no authored secret reaches the HTML.

## Assessments

`src/actions/quiz-submit.ts` exposes authenticated `beginQuiz(scope, targetId)` and `submitQuiz({attemptId,selections})`. Each selection contains only `questionId` and one answer shape for that question's kind. Client scores, total counts, elapsed times and correctness flags are rejected.

### Question kinds

Nine kinds, with their shapes, public projection and grading in `src/lib/quiz-kinds.ts` (pure, shared by server and UI): four single-choice kinds (concept, predict-output, syntax, spot-the-bug) plus true-false, multi-select, fill-blank, order-lines and match-output. The browser gets `publicQuestion`, which lists every kind explicitly, so a new kind cannot leak a key by default: no `answer`, `explain` or match `pairs`; order-lines lines and match-output outputs arrive in a fixed per-question shuffle with opaque ids (`line-N`, `output-N` by display position), never the authored order. `gradeResponse` grades on the server from the attempt's stored snapshot: single choice and true-false by the keyed option, multi-select as an exact set, fill-blank after trimming surrounding whitespace only, order-lines by line id (every line once), match-output only when every snippet has its own output. An answer shaped for another kind, an unknown id or a repeated item is invalid, not wrong. The shuffle (`permutation`) must stay stable, because open attempts and review cards are graded by recomputing it.

Controls work without a pointer: order-lines moves lines with labelled up and down buttons and announces each move; match-output has one labelled select per snippet; fill-blank is a labelled text box. The same controls serve the quiz runner and spaced review (`src/components/quiz-answer.tsx`). Authored shapes are checked by `script/content/quiz-questions.mjs` in the content build; `pnpm validate:quiz` runs every predict-output, fill-blank, order-lines and match-output program on CPython. Lesson meta carries `quizKinds` (questions per kind), which the `/quizzes` kind filter reads without loading quiz bodies.

The server validates a canonical lesson/module/final target, chooses questions, and issues an unpredictable UUID owned by the session user. The attempt expires after 60 minutes. Lesson questions preserve curriculum order; module and final exams sample 15 and 30 questions respectively. Issuance is limited to 30 attempts per user per hour, including abandoned attempts.

`assessment_question_snapshots` stores immutable revisioned course questions once per curriculum pool. The issued row stores only ordered question IDs. This avoids copying full question text into every learner attempt. Scoring reads the stored revision, so deploying edited content cannot silently change the answer key for an active attempt.

Authenticated client props contain public prompts/options only. The server returns answer keys and explanations after finalization. The curriculum and guest lesson-quiz checks are public (coding practice requires sign-in): this is an unproctored learning assessment, not a secret question bank or identity verification system.

Finalization uses one conditional SQL insert, a unique issued-attempt key and database triggers. The result, finalized timestamp and missed-question review cards commit together. A repeated submission returns the existing committed result. Missing selections count wrong; unknown/duplicate question IDs and nonexistent options reject the submission. Failed network responses can safely be retried.

Historical client-supplied quiz results remain available to administrators as unverified history. They do not contribute to verified progress, quiz XP or certificate eligibility. Learners must retake their final exam after this security migration.

## Python and coding practice

Python runs only in the learner's browser, using disposable workers on the separately deployed runner origin. See `IMPLEMENTATION_RUNNER.md` and the runner deployment documentation. Neither the application Worker nor D1 executes learner Python. Stop and timeout terminate the worker; the next execution starts with clean state.

Coding submissions contain bounded source, hint count and reported stdout. The server compares reported stdout with the canonical expected output for practice feedback. Because browsers can fabricate stdout, matching output is stored as **self-reported practice completion**, with `practice_only=1`, `passed=0` and **zero assessment XP**. Practice completion badges describe practice participation. Viewing a solution no longer pretends to be a server-enforceable mastery rule.

### Lesson Lab tasks

A lesson may carry a Lab: `labTasks[]` in `content/lessons/<id>.json` (authoring rules in `content/CONTENT_SPEC.md`, shape checks in `script/content/lab-tasks.mjs`, type `LabTask` in `src/content/types.ts`). Kinds: `write`, `complete`, `fix`, `predict`, `trace`, `refactor`, `challenge` (labels and pass rules in `src/lib/lab-tasks.ts`).

- Tasks live only in the server lesson body (`src/content/lessons/<id>.json`); the public lesson copy and `lesson-secrets.json` never contain them. List metadata carries `labIndex` (task id and kind) so the `/labs` hub counts tasks without loading bodies, and `STATS.labTasks` counts them.
- Progress id `lab:<lessonId>:<taskId>` in the same exercise tables, so no migration. Lesson Lab tasks gate nothing: module and final exam gates and the module capstone lock still use `exerciseIdsForModule`, which does not include them.
- Clients get `clientLabTask` (`src/lib/exercise-projection.ts`): no solution, hints or refactor patterns; a `predict` task also omits its expected output and tests; a `trace` task sends only its column names and row count.
- Pass rules (`practicePassed`), all self-reported practice with zero XP: reported output must match; `predict` also needs the typed `prediction` to match on the server; `refactor` needs the submitted source to meet the rule; `trace` passes only through `checkLabTrace`, which compares the table on the server and returns wrong coordinates only. A task's course must be unlocked (checked on primary through its lesson).
- Hints and answers use the recorded reveal actions; the answer of a `predict` task is its output and of a `trace` task its table. A pass after a reveal stays "solution revealed".
- When a `write`, `complete`, `fix`, `refactor` or `challenge` task's written hints run out (and any AI hint), the card offers "Still stuck?" in place of the whole solution (`src/components/lab/stuck-help.tsx`, rules in `src/lib/lab-arrange.ts`): first "Arrange the lines", where `startLabArrange` sends the solution's non-empty lines in a seeded shuffle that is never the solved order and `checkLabOrder` marks only the first wrong line or, when right, puts the code in the editor; then "Show the next line" and "Show all" through `revealLabSolutionLines`, which records a solution reveal like "Show solution". Arranging saves nothing; a solution under 3 or over 15 lines skips straight to the line reveal. After a pass the plain "Show solution" stays. No XP either way. The quiz order-lines control and this step share `src/components/order-lines.tsx`.
- Pages: `/labs` and `/labs/[course]` (course, module, lesson Labs with done/total, `?kind=<kind>` filter, module drills and capstone links), `/labs/[course]/[module]` (drills, capstone and the module's lesson Labs), `/labs/[course]/[module]/[lesson]` (prebuilt only when the lesson has tasks in a released course), and the Read, Lab, Quiz switch on the lesson page.
- `pnpm validate:labs` (`script/validate-labs.mjs`, also the last step of `pnpm verify`) runs every task on CPython: solutions print the expected output and pass their tests; `write`, `complete`, `fix` and `challenge` starters do not already pass; `refactor` starters print the same output but break the rule; `predict` programs print the expected output; `trace` tables equal a real `sys.settrace` line trace.

## Review schedule

A missed lesson quiz answer is immediately due. Review submissions contain the stable question ID, one answer shape for its kind, curriculum hash and row revision. The server computes correctness and conditionally changes a due row once. Replays, stale revisions, other users' rows, future cards and changed curricula cannot advance the schedule.

| Box | Wait after a review |
|---|---|
| 0 | 10 minutes |
| 1 | 4 hours |
| 2 | 1 day |
| 3 | 3 days |
| 4 | 7 days |
| 5 | 16 days |
| 6 | 35 days |

Correct answers advance one box; a miss returns to box 0. The scheduling source is `src/lib/review.ts`. Legacy positional cards and cards whose curriculum revision changed are excluded from active statistics and due sessions; retaking a lesson quiz refreshes that lesson's queue from stable current IDs.

## XP and certificates

Lesson participation earns 10 XP per completed lesson. Verified quizzes award XP once, on the learner's first completed attempt for each target: +2 XP per correct answer and -2 XP per incorrect answer (net floored at zero), plus a one-time +10 XP bonus when that first attempt is a perfect score. Later attempts, including improved or perfect retakes, and request replays earn nothing. Browser practice, notes, reviews and playground runs earn no assessment XP. The committed attempt's `xp_earned` receipt is the authoritative quiz XP contribution; indexed database summaries maintain authoritative quiz/lesson totals.

A course certificate requires every canonical lesson completed and at least **80%** on a verified final exam. The shared constant is `FINAL_PASS_RATIO` in `assessment-contract.ts`. Issuance atomically rechecks account status, lesson coverage and qualifying result, captures the recipient name, and stores a random UUID and SHA-256 of canonical fields. This hash detects inconsistent stored fields; it is not a digital signature or a substitute for database access control.

### Courses

`content/courses.json` is the course registry; the content build (`script/content/build.mjs`) validates it (unique ids, known prerequisites, at least one course) and requires every `content/m*.json` module to name its `course`. Course ids are permanent once a certificate is issued and are part of the certificate hash. `python-foundations-v1`, `practical-python-v1` and `python-in-depth-v1` are released, six modules each; the old `python-from-scratch-v1` is gone (hosted learner data is reset with 2.0, so no old certificate is kept). An unreleased course serves no assessment and issues no certificate.

- Each course has one certificate (`issueCertificate(userId, courseId)`), gated on that course's lessons and its own final at `/quizzes/[course]/final-exam`; the certificate page is `/certificates/[course]` and `/certificates` lists every course's state. The final target id is the course id.
- Every released course is open (owner decision 2026-11-28). A prerequisite is a recommendation shown on the course page, never a gate: `courseUnlocked`, `modulePracticeLock` and the lesson, module-exam and final-exam prerequisites in `beginQuiz` and `submitExercise` were removed.
- A placement exam is `scope='final'`, `target_id='<prerequisiteId>:placement'`, drawn from the prerequisite's questions with no lesson gates. It unlocks nothing, never issues a certificate, and can be issued once per 24 hours per learner and course (atomic check in the issue statement).
- Verification accepts every known course id, including the legacy one, and reports that course's name.

`/certificate/verify` is the public lookup page. `/api/certificate/verify/[id]` returns only validity, course name, recipient name, issue timestamp and revocation state. It returns no user IDs, grades, email addresses or source code. Revoked certificates cannot verify as valid. Account erasure cascades to issuance records; their previous public URLs then stop verifying.

Run `pnpm test:security` and `pnpm test:integration`. Assessment tests cover ownership, expiry, canonical answer validation, concurrent finalization, bounded issuance, practice classification, review replay protection and certificate eligibility/revocation.

## Cheat sheets

`content/cheatsheets.json` holds one sheet per module (18), each a title, an intro and sections of rows (`code`, `note`, optional `fragment`). `pnpm validate:cheatsheets` (also in `pnpm verify`) fails a module with no sheet, a sheet for no module, an empty row, and any row that is not a fragment and does not run on CPython on its own in a fresh interpreter and an empty folder. A fragment is a line or two that shows a shape (a decorator line, a stacked `with`) and is labelled as such on the page. Each row on `/cheatsheets/[course]/[module]` has Copy (Clipboard API, falls back to selecting the code) and Open in Playground, which links to `/playground?snippet=cs:<module>:<n>`; the Playground looks the row up on the server (`src/lib/cheatsheet-snippet.ts`, n counts rows across the sheet from 1), so an address never carries code, and an unknown or malformed id opens the usual blank file. Each sheet links to its module Lab. Printing (the page's Print or save as PDF button, `window.print()`) keeps the title, `pylabs.mahadi.net` and the rows, in ink on white whatever the theme, with no row split across pages; nothing is rendered to PDF on the server.
