# Content and learning engine

The source of curriculum truth is `content/`; `pnpm content` compiles it to `src/content/bundle.json` and typed accessors. Current inventory is 12 modules, 72 lessons, 1080 questions and 120 exercises. Treat `STATS` in the compiled bundle as authoritative when content changes.

## Lesson completion without study timers

Interactive lesson pages save completion when a signed-in learner selects **Mark lesson complete**. Reading time and other active devices do not delay that control. The content-only First Program lesson completes through its passing lesson quiz. Replays do not issue another lesson-completion award. Module Labs and exams still require their existing completion and verified-quiz prerequisites on primary; the removed administrator timer waiver no longer bypasses them.

Migration `0029_drop_study_timers.sql` removes the timer tables. It leaves existing XP events, XP totals and lesson progress intact. The historical `lesson_timer` event name remains solely for award deduplication. Export timer tables before an approved rollout if they need to be retained. No hosted migration is part of source validation.

## Lesson renderer

Every lesson page renders through one component, `LessonBody` in `src/components/lesson/lesson-body.tsx`, fed the public lesson content (`enriched`). It shows only the sections the lesson has, in this order: concept, syntax, worked examples, pitfalls, real world, case study, guided labs, practice tasks, check yourself, takeaways, common questions, deep dive. The reading sections (`reading.tsx`) are server components. Only guided labs and practice tasks (`labs.tsx`) and the unscored check-yourself questions (`self-check.tsx`) run on the client. Hints, solutions, expected output and practice answers are never in the props. They are fetched by path through `revealLessonSecret` (`use-lesson-secrets.ts`) after sign-in, and the reveal allowlist never includes a scored quiz key. `tests/lesson-body.test.tsx` server-renders all 72 lessons and checks their sections and that no authored secret reaches the HTML.

## Assessments

`src/actions/quiz-submit.ts` exposes authenticated `beginQuiz(scope, targetId)` and `submitQuiz({attemptId,selections})`. Each selection contains only `questionId` and `chosenOptionId`. Client scores, total counts, elapsed times and correctness flags are rejected.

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

- Tasks live only in the server lesson body (`src/content/lessons/<id>.json`); the public lesson copy and `lesson-secrets.json` never contain them. List metadata carries `labIndex` (task id and kind) so the `/lab` hub counts tasks without loading bodies, and `STATS.labTasks` counts them.
- Progress id `lab:<lessonId>:<taskId>` in the same exercise tables, so no migration. Lesson Lab tasks gate nothing: module and final exam gates and the module capstone lock still use `exerciseIdsForModule`, which does not include them.
- Clients get `clientLabTask` (`src/lib/exercise-projection.ts`): no solution, hints or refactor patterns; a `predict` task also omits its expected output and tests; a `trace` task sends only its column names and row count.
- Pass rules (`practicePassed`), all self-reported practice with zero XP: reported output must match; `predict` also needs the typed `prediction` to match on the server; `refactor` needs the submitted source to meet the rule; `trace` passes only through `checkLabTrace`, which compares the table on the server and returns wrong coordinates only. A task's course must be unlocked (checked on primary through its lesson).
- Hints and answers use the recorded reveal actions; the answer of a `predict` task is its output and of a `trace` task its table. A pass after a reveal stays "solution revealed".
- Pages: `/lab` (course, module, lesson Labs with done/total, `?kind=<kind>` filter, module drills and capstone links), `/lab/[lessonId]` (404 unless the lesson has tasks in a released course), and a link card on the lesson page.
- `pnpm validate:labs` (`script/validate-labs.mjs`, also the last step of `pnpm verify`) runs every task on CPython: solutions print the expected output and pass their tests; `write`, `complete`, `fix` and `challenge` starters do not already pass; `refactor` starters print the same output but break the rule; `predict` programs print the expected output; `trace` tables equal a real `sys.settrace` line trace.

## Review schedule

A missed lesson quiz answer is immediately due. Review submissions contain the stable question ID, selected option ID, curriculum hash and row revision. The server computes correctness and conditionally changes a due row once. Replays, stale revisions, other users' rows, future cards and changed curricula cannot advance the schedule.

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

`content/courses.json` is the course registry; the content build (`script/content/build.mjs`) validates it (unique ids, known prerequisites, exactly one legacy course) and requires every `content/m*.json` module to name its `course`. Course ids are permanent once a certificate is issued and are part of the certificate hash. Today every module belongs to the legacy course `python-from-scratch-v1`, which keeps issuing; `python-foundations-v1`, `practical-python-v1` and `python-in-depth-v1` are defined but unreleased until their content lands. An unreleased course serves no assessment and issues no certificate.

- Each course has one certificate (`issueCertificate(userId, courseId)`), gated on that course's lessons and its own final. The final target id is the course id; the legacy course keeps its historical `final:all`.
- A course with a prerequisite unlocks when the learner holds an unrevoked certificate for the prerequisite or the legacy course, or a verified passing (80%) placement exam for the prerequisite. `courseUnlocked` in `src/db/queries/certificates.ts` decides on primary; `beginQuiz` and `submitExercise` enforce it, not only the pages.
- A placement exam is `scope='final'`, `target_id='<prerequisiteId>:placement'`, drawn from the prerequisite's questions with no lesson gates. It unlocks only the next course, never issues a certificate, and can be issued once per 24 hours per learner and course (atomic check in the issue statement). It requires the tested course itself to be unlocked.
- Verification accepts every known course id, including the legacy one, and reports that course's name.

`/certificate/verify` is the public lookup page. `/api/certificate/verify/[id]` returns only validity, course name, recipient name, issue timestamp and revocation state. It returns no user IDs, grades, email addresses or source code. Revoked certificates cannot verify as valid. Account erasure cascades to issuance records; their previous public URLs then stop verifying.

Run `pnpm test:security` and `pnpm test:integration`. Assessment tests cover ownership, expiry, canonical answer validation, concurrent finalization, bounded issuance, practice classification, review replay protection and certificate eligibility/revocation.
