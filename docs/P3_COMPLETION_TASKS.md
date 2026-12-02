# P3 one content source tasks, 2026-11-07

Owner decisions (2026-11-07): base on the committed P2 branch; delete legacy `blocks`, `keyPoints` and the ignored m*.json `quiz` with the dead code that used them (Blocks fallback, worked-example XP path); delete the `content/enriched/` and `data/curriculum/enriched/` mirrors and their scripts; delete root `quiz` copies and root fields duplicated in `enriched_content` from `content/lessons/*.json`. `content/quizzes/` stays the single scored-quiz source.

- [x] Move `summary`, `minutes` and `exercise` from m*.json lessons into `content/lessons/<id>.json`; m*.json keeps module metadata and the ordered lesson id list.
- [x] `script/content.mjs` reads lesson metadata and exercise from `content/lessons/`; drop `blocks`, `keyPoints` and the m*.json quiz.
- [x] Remove root `quiz` and root duplicates of `enriched_content` fields from `content/lessons/*.json`.
- [x] Remove dead code: lesson page Blocks fallback and keyPoints list, `isWorkedExampleId`/`submitWorkedExample` and their client wiring, unused types.
- [x] Delete `content/enriched/`, `data/curriculum/enriched/`, `script/merge-enriched.ts`, `apply-ladder-learning.ts`, `repair-ladder-content.mjs`, `update-lesson-titles.ts`, `convert-enriched-to-blocks.ts` and their package.json entries; update tests and docs that reference them.
- [x] Confirm the regenerated bundle is otherwise unchanged (same lessons, quiz counts, exercises, enriched data).
- [x] Docs: THREE_COURSE_PLAN tick, CONTENT docs, AGENT_LOG entry, TESTING_EVIDENCE results.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage check, docs:validate, build and secret checks.
