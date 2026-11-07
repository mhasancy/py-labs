# P7: Quiz kinds

Branch `feat/p7-quiz-kinds`, stacked on `feat/p6-lab-engine` (PR #35). Quiz size stays at 15 per lesson (owner decision, 2026-11-07).

## Design

- Five new kinds beside concept, predict-output, spot-the-bug and syntax: `true-false` (two-option choice), `multi-select` (exact set), `fill-blank` (trimmed exact text), `order-lines` (Parsons, move buttons, no drag), `match-output` (pair snippets with outputs).
- `QuizQuestion` is a union; `isChoiceQuestion` (in `src/content/kinds.ts`, free of the curriculum JSON) narrows to the single-choice shapes. Answer keys stay out of `PublicQuestion`.
- Wire: a submission selection carries the field its question kind needs (`chosenOptionId`, `chosenOptionIds`, `text`, `order`, `pairs`). The server reads only the field of its own kind. A malformed answer rejects the whole submission; a missing one counts wrong.
- Shown order of lines and outputs is a deterministic shuffle of the question id (`displayOrder`), never the working order, so the server maps shown positions back without per-attempt state.
- Stored answers keep `chosen` (-1 for the new kinds) and `correct`, plus `response`: the learner's answer in true terms for the result view. The review trigger is untouched.
- Spaced review and flashcards stay single-choice: non-choice questions are removed from `review_items` in the finalization batch and skipped by the due list, `finalizeReview` and `revealFlashcardAnswer`.
- `pnpm validate:quiz-kinds` runs fill-blank, order-lines and match-output on CPython. Shape rules for every kind are in `script/content.mjs` (`checkQuizBank`).

## Tasks

- [x] Survey assessment contract, grading, runner, review, flashcards, hub, tests.
- [x] Types: question union, `kinds.ts`, `LessonMeta.quizKinds`.
- [x] Contract and grading: submission schema, public projection, per-kind grading, stored `response`.
- [x] Keep review and flashcards single-choice.
- [x] UI: runner inputs for every kind, finalized review for every kind.
- [x] Quiz hub: filter lesson quizzes by kind.
- [x] Content: five sample questions in the `for-loop` bank (replace q11 to q15, bank stays 15); validator.
- [x] Tests: grading, projection, pipeline, UI markup; test helper for all kinds in existing suites.
- [x] Docs and gates.

## Notes

- The `for-loop` questions q11 to q15 were filler concept items; replacing them changes that lesson's quiz revision, so review rows for it become historical.
- Authoring the new kinds across all lessons belongs to the course phases P8 to P10.
- Exams and finals sample from all lesson banks, so a module or final containing `for-loop` can now include the new kinds.
