# Taste audit: speed, code, and every page

Branch `redesign-claude`, on top of the motion redesign ([MOTION_REDESIGN.md](MOTION_REDESIGN.md)). Started 2026-11-30. Executed results go to [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

## Brief

The owner asked for the full `design-taste-frontend` method on every page: find slow loads, freezes, alignment and design faults, make the site faster without removing the motion work, make code text heavier and clearer (another font if a better one exists), improve the code colours, and leave a design system and rules that other agents follow.

## Tasks

- [x] Read the taste skill, its gate and its speed budget
- [x] Build production and measure every page, signed out, as a learner and as the operator, on a throttled CPU
- [x] Run the skill's copy, consistency, layout and speed checkers; sort findings into faults and deliberate differences
- [x] Fix speed
- [x] Code font and code colours
- [x] Fix design faults
- [x] Measure again, run the gate
- [x] Design system and agent rules: DESIGN_SYSTEM.md (rules 12 to 19, Code text, Speed, Definition of done, Taste gate), AGENTS.md (UI speed), CLAUDE.md, `tests/ui-rules.test.ts`, `pnpm audit:ui`
- [x] Typecheck, lint, unit tests of what changed, agent log, evidence

## What was slow, and why

| Symptom | Cause | Change |
|---|---|---|
| A lesson froze for 1.3 to 1.7 s | Every CodeMirror was built in the task that loaded it, each one laying the whole page out | `buildWhenNear`: near the screen, one at a time, in idle moments; static highlighted code of the same size until then; a Suspense boundary a section |
| Home scrolled at 37 frames a second | Four scroll handlers read layout after another wrote it; scroll variables were inherited by whole sections; `body:has()` restyled the page | One shared frame (read, then write), `@property` without inheritance, the header as the subject of `:has()` |
| Home used 35% of the CPU at rest | Lenis asked for 60 frames a second for ever, and the hero drew all of them | Lenis wakes on the wheel; the hero draws 30 a second unless touched |
| Up to 163 requests on a page | `next/link` prefetches every link in view, twice, and every page is rendered on demand | `@/components/link`: only when reached for |
| 340 KB of script on a text page | `zod` for one subtraction, the whole changelog for one version string, Motion for two effects, menus, dialogs, positioning and selects on every page | Split modules, plain CSS, `OnIntent` |
| 500 KB on Home | three.js for one draw call | The same shaders in plain WebGL 2 |
| Lessons carried 2,750 to 3,430 elements | One element for every space and bracket of every snippet | Tokens merge; plain text is bare; still code is one HTML string |

Nothing the owner asked for in the motion redesign was removed. The hero, its wave and pointer, the typing, the pinned scenes, the stacked sheets, the flood, the inertial wheel and the wordmark are all there.

## Code

JetBrains Mono at weight 500 (keywords and defined names 700) replaces Consolas in the editors and Recursive Mono in static code, so code has one face for the first time. Compared at 14px with Consolas, Recursive Mono and Atkinson Hyperlegible Mono on the same snippet: it had the clearest `Il1|`, `O0` and brackets. 14.5 KB, ligatures cut. The colours moved from Catppuccin (5:1, violet keywords on a green ground) to one hue a role at 5.8:1 or more, with no violet; brackets and commas are plain in static code as they are in the editor.

## Design faults fixed

- One text step for each heading level. Section titles were as large as page titles on docs, cheat sheets, courses, quizzes and exams; the closing line of Home was larger than its headline.
- Home's two-part sections start their right part on one line (`split`); they started on four different ones.
- 320px: the story on Home ran 55px past the edge, a docs button 9px. 390px: names and XP overlapped on the leaderboard, names and groups in the reference index.
- 44px targets on touch everywhere; dozens were 24 to 40px.
- Keyboard: Tab arrives at once instead of during a smooth scroll, hidden steps of the story are never focused unseen, the section bar steps aside.
- Heading levels on docs and notifications; unique names for code outputs, final exams and XP history; run-on headings in docs and the reference.
- A still picture when WebGL is refused. Text that recedes under the next course sheet stays at 4.5:1.

## Left as they are

The deliberate differences are listed in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#taste-gate). Also left: CodeMirror is the unminified upstream file (hash-checked); lesson chips (`pop-in`) appear as their step appears; the admin activity and learner pages have two regions of one name (axe best practice, not a WCAG failure).
