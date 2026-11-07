# R2 foundations of the system tasks, 2026-11-07

Owner decisions (2026-11-07): Direction A motion tokens 120/160/200ms with one ease-out curve and no overshoot; Direction A primitive set (spotlight border, click ripple, number counter, reveal and type-in, pass/fail feedback; no magnetic, no tilt); no animation library yet (plain CSS and small hooks; Motion only when a page needs layout or drag animation).

Branch `feat/r2-foundations` from `feat/three-courses` at 62f2246. `docs/REDESIGN_PLAN.md` has uncommitted R1 status edits in the `feat/three-courses` working copy, so its R2 tick waits until those are committed; this file is the R2 task list until then.

- [x] Motion tokens in `globals.css` (`--motion-fast`, `--motion-base`, `--motion-slow`, `--motion-ease`).
- [x] Effect classes: `fx-spotlight`, `fx-ripple`, `fx-reveal`, `fx-shake`, `fx-pulse`, `fx-check-draw`, with explicit reduced-motion end states.
- [x] Primitives in `src/components/fx/`: `useReducedMotion`, `Spotlight`, `useRipple`, `Counter`, `Reveal`, `TypeIn`, `playFeedback`, `PassCheck`. Fine pointers only for pointer effects; content readable with JavaScript or motion off; screen readers get final values and full text.
- [x] Tests for each primitive (jsdom) and the CSS contract.
- [x] Docs: DESIGN_SYSTEM motion tokens and effects catalog, AGENT_LOG entry, TESTING_EVIDENCE results.
- [x] Run typecheck, lint, test, test:security, coverage check.
