# P2 one lesson renderer tasks, 2026-11-07

Owner decision (2026-11-07): delete all 61 bespoke lesson views; the JSON lesson content becomes what learners see. Widgets and prose that exist only inside the view TSX are dropped (git keeps them; P8 to P10 rewrite every lesson).

Found during planning: the generic renderer (`src/components/enriched-lesson-view.tsx`) receives exercise solutions, hints, expected output, practice-task solutions and booster quiz answers/explanations in its client props, so the 11 lessons it serves today ship answers to the browser. `verify-client-secrets` scans only `.next/static`, so it does not see RSC/HTML payloads.

- [x] Build: strip secrets from `enriched` and give each exercise, task and booster question its reveal paths into `lesson-secrets.json`.
- [x] Build: map `practice_exercises`, `self_study_exercises`, `interactive_quiz` and `quiz_questions` into the generic labs and booster.
- [x] Build: render root-only lesson fields (mental model, sections, edge cases, debugging, best practices and others) into sanitized `deep_dive` HTML sections.
- [x] Renderer: reveal hints, solutions, expected output and booster answers through `useLessonSecrets` (sign-in required); add the Deep dive section.
- [x] Page: route every lesson to the generic renderer; delete the 61 views, `lazy-views.tsx` and the bespoke branches.
- [x] Tests: secret-free renderer props for all 72 lessons, revealable allowlist, scored-key reveal refusal, page smoke. E2e and visual baselines not re-run (the first-program visual baseline will change).
- [x] Built-bundle check: no client chunk or rendered lesson payload carries quiz answer keys or solutions.
- [x] Docs: THREE_COURSE_PLAN tick, AGENT_LOG entry, TESTING_EVIDENCE results.
- [x] Run typecheck, lint, test, test:security, test:integration, coverage check, docs:validate, build and bundle checks.
