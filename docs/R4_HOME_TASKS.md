# R4 (page 1 of 10): Home

Branch `feat/r4-home`, stacked on `feat/p7-quiz-kinds` (PR #36). Owner decisions 2026-11-07: one PR per Tier 1 page, starting with Home; Direction A, Terminal Native; signed-in "today" layer; Playwright baselines run locally.

R4 order (REDESIGN_PLAN): Home, courses, course, module, lesson, Lab, quiz, exams, leaderboard, dashboard. Each page lands as its own PR with this kind of task file.

## Design

- Flat Direction A surfaces: no floating orbs, glass card or spinning gradient border; mono kickers, `>` prompts, a blinking terminal cursor, one terminal card.
- The h1 is static server text (`Learn Python by running it.` or `Welcome back, <first name>.`). The old typewriter heading started empty, so the h1 had no text until JavaScript ran. `TypewriterHeading` and `GlyphField` stay in the repo, unused by Home.
- Signed-in learners get a `today` terminal listing (streak, daily goal, review due, next lesson, unread updates) from three small per-learner reads. Guests make no database read on Home.
- Numbers (courses, lessons, Lab tasks, quiz questions) come from the curriculum stats and roll up with `Counter`. The season panel reads `seasonAt`, not the database. The mockup's fake leaderboard rows are not shown; no data is invented.
- Stays: `button-start` ("Start module 1" or "Continue learning"), `button-up-next`, `button-signup-benefits`, `#why-sign-up` with "What an ID Gets You", the course cards.
- Dropped: the four feature cards (their facts moved into the lead and the Lab panel) and the bottom call-to-action card (the Lab panel carries Lab and quizzes).

## Tasks

- [x] Survey the current Home, the mockups, design rules and the effects primitives.
- [x] Rebuild `src/app/page.tsx`.
- [x] Home smoke tests for a guest and a signed-in learner.
- [x] Run the visual and a11y Playwright projects for `/`. Screenshots were captured (`.visual-baseline/`, local) but could not be viewed here, because the image reader is blocked in this environment; the check is axe plus a no-sideways-scroll assertion, not a visual review. The owner should look at `/` in both themes.
- [x] Docs: REDESIGN_PLAN tick for Home, AGENT_LOG, TESTING_EVIDENCE.
- [x] Gates, commit, push, PR into `feat/p7-quiz-kinds`.

## Notes

- `tests/accessibility.test.ts` gained a Home axe test (guest and learner, both themes, desktop and phone, no sideways scroll). Scroll-reveal panels are scrolled into view first, because axe measures contrast on a section that is still fading in.
- `signup-benefits.spec.ts` "the highlighted Create ID button reveals the full benefits section" fails on the unchanged branch too (the header does not reappear after the wheel scroll); it is not caused by this page change and is left alone.

- Visual baselines are local only (`.visual-baseline/` is ignored, see `playwright.visual.config.ts`); they are not committed and not a CI gate. The signed-in Home is not in the visual route list.
- No ripple on the buttons yet: the `fx-ripple` host needs a client wrapper, and server `ButtonLink` has none. Left for the shared button pass.
