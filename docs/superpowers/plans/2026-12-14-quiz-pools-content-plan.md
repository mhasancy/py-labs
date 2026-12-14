# Quiz pools: content plan (plan V13, owner answer R4)

Owner answer R4: grow each lesson's quiz from 12 to 18 questions and have the server draw 12 per attempt, so a retake differs. R4 said "after V14 ships", and V14 is written. This plan is step 1 of V13: it asks for the owner's yes before any question is written. No question is written and no code is changed by this file.

## Owner decisions this plan needs

| # | Question | Proposal |
| --- | --- | --- |
| Q1 | Which lessons get six more questions? | The 62 lessons listed in `content/course-plan.json` (not the 9 project pages), in four batches by course, so a batch can ship and be checked before the next. 372 new questions in all. |
| Q2 | Draw rule for one attempt | 12 of 18, keeping today's mix of 5 easy, 5 medium and 2 hard, and at least 3 predict-output when the pool has them. Draw by a seeded shuffle done when the attempt is issued. |
| Q3 | Exams | Module and final exams already draw from lesson quizzes (`sampleQuestions`). They then draw from bigger pools too. Exam sizes do not change. |
| Q4 | Guest practice (V12) | Guest practice draws 12 of 18 in the browser-visible set too, using the same draw function, so a guest also sees a different set on a second try. |
| Q5 | Order of work | Content first (batch by batch, pool still scored in full until the draw ships), then the draw as its own plan and its own PR. A pool of 18 scored in full would change every learner's score denominator, so the draw must ship in the same release as the first batch that exceeds 12, or the batch stays on a branch. |

## What the code does today (read before writing this plan)

- `src/lib/assessment.ts`: the issuing code builds `questions` from `pool`. For `scope === "lesson"` it uses the whole pool. For exams it calls `sampleQuestions`. The issued ids are stored in `issued_assessment_attempts.questions_json`, and finalization reads them back from `assessment_question_snapshots` by id and curriculum revision. So the server already stores the drawn ids on the attempt and marks only those. No migration is expected for the draw.
- `xp_award_baseline` (frozen by 0031) and the XP ledger pay a retake only the improvement over credit, and the perfect bonus is tied to a perfect score. Drawing 12 keeps the maximum at 12, so amounts in `src/lib/xp/rules.ts` do not change. The baseline for an old best result still means "of 12".
- The build fails if a scored quiz question repeats a guess-card activity in another lesson (found twice in V14). Six new questions per lesson raise that risk, so each batch runs `pnpm content` and the three validators.

## Shape of the six new questions per lesson

Same as the 12 that exist, and the same spec (`content/CONTENT_SPEC.md`): one more each of predict-output, concept, spot-the-bug, fill-blank, multi-select and true-false. Difficulty of the six: 2 easy, 3 medium, 1 hard, so the pool of 18 is 7 easy, 8 medium and 3 hard, and the draw can still make 5, 5, 2. Rules for every question:

- Every code answer and every predicted output is produced by running real Python in the authoring script, never typed by hand.
- Wrong options must not include the correct answer or a duplicate of another option.
- No `input()`, no emoji, no em dash.
- A question must test something the lesson teaches. It must not repeat a question already in the quiz, or an activity in the lesson.
- The explanation says why the right answer is right.

## Batches

| Batch | Course | Lessons | New questions |
| --- | --- | --- | --- |
| B1 | Python in Depth | 21 | 126 |
| B2 | Practical Python | 16 | 96 |
| B3 | Python Foundations (without Exam Skills) | 20 | 120 |
| B4 | Exam Skills | 5 | 30 |

Total 62 lessons and 372 questions. Python in Depth goes first because its quizzes are the longest and its lesson code is the hardest to get wrong by hand.

## Checks when the content is written

1. `pnpm content`, then `node script/validate-quiz.mjs`, `validate-lessons.mjs` and `validate-labs.mjs` pass on CPython after each batch.
2. Every lesson quiz has exactly 18 questions with the kind and difficulty counts above.
3. Scoped tests: `tests/quiz-economy`, `tests/content-pipeline`, `tests/lesson-budget` and the quiz tests that pin question counts (their numbers change and are updated, never loosened).
4. The draw (separate plan, step 2 of V13) is tested with a seeded shuffle: always 12, always the mix, no repeat in one attempt, different sets on retakes.

## Estimate

About 6 questions per lesson, authored by script with real Python results. B1 to B4 are four commits per batch or one per lesson, and the draw is its own PR after the owner approves this plan.

## Not decided here

- Whether a learner sees a "new questions" note on a retake (proposal: no, it just differs).
- Any change to XP amounts, seasons or badges (none proposed).
