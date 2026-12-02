# Website redesign plan

Status: proposal awaiting owner approval. Branch `feat/three-courses`. Companion plans: [THREE_COURSE_PLAN.md](THREE_COURSE_PLAN.md) (courses, Lab, quizzes) and [XP_SEASONS_PLAN.md](XP_SEASONS_PLAN.md) (XP and leaderboard seasons). Owner decisions are marked **Decision**. This file is also the task list for the work; tick items as they land.

## 1. Goal

Redesign the whole site around the three courses, the Lab and the quiz system, with interaction and motion that make learning feel alive: pointer-aware surfaces, satisfying click feedback, scroll-driven storytelling on marketing pages and clear progress moments (XP gain, level up, certificate). The look must stay inside the design system tokens and stay fast and accessible.

## 2. Research (first step, before any page is built)

| Source | What to collect | Access |
|---|---|---|
| Framer templates and Framer Marketplace | hero layouts, section rhythm, scroll effects, pricing/feature grids | public |
| Mobbin | real app flows: onboarding, course overview, lesson player, quiz feedback, leaderboard, profile, empty states, mobile nav | needs the owner's sign-in in the browser pane |
| GSAP showcase and GSAP demos (ScrollTrigger, SplitText, Flip, Observer) | scroll scenes, text reveals, layout morphs | public |
| Motion (motion.dev) examples | layout animation, gestures, drag-to-reorder, shared element transitions | public |
| Awwwards, Godly, Land-book, Codrops | interaction ideas: cursor effects, magnetic buttons, hover distortions | public |
| React component galleries (Aceternity UI, Magic UI, React Bits, shadcn blocks) | ready interaction components to adapt | public, check each licence |

Rules: take patterns, not copies. Never reproduce a specific product's branding, art or layout wholesale. Record every component taken from a gallery with its source URL and licence in `docs/design/SOURCES.md` before it lands.

Output: `docs/design/moodboard.md` with screenshots, links and a short note per pattern, then **three visual directions** shown as clickable mockups of Home and the lesson Lab. **Decision:** pick one direction.

## 3. Interaction catalogue (candidates; final list follows the chosen direction)

| Where | Effect | Built with |
|---|---|---|
| Course and module cards | pointer-follow spotlight border, slight 3D tilt on hover, press-down scale on click | Motion |
| Primary buttons | magnetic pull toward the pointer, click ripple from the click point | Motion |
| Home hero | split-text reveal, live Python terminal typing (existing), glyph field that reacts to the pointer (existing, upgraded) | GSAP SplitText, existing components |
| Home sections | scroll-pinned course journey (Foundations to In Depth), progress line that draws as you scroll | GSAP ScrollTrigger |
| Lesson page | reading progress bar, code blocks that highlight the line being explained on scroll | GSAP ScrollTrigger |
| Lab | pass: check mark draw and green pulse; fail: short horizontal shake on the result, not the editor | Motion |
| Quiz | option press feedback, correct/incorrect reveal after finalization, order-lines drag with keyboard fallback | Motion Reorder |
| XP | counter roll-up on gain, level-up burst, season rank change toast | Motion, small canvas burst. As built in X5 (2026-11-27): the XP page counts lifetime XP up with `Counter`, the nav pill's number pops in on each award, and the level-up card uses the existing `pop-in` and `pulse-ring` effects (no canvas, no new keyframe); the rank change toast is not built, since it would need polling |
| Leaderboard | rows animate to new positions, own row highlighted and pinned | Motion layout |
| Page changes | cross-fade and shared element transition for course card to course page | View Transitions API, Motion fallback |
| Certificate | seal reveal on earn | Motion |

## 4. Technology

- **Motion** (`motion`, MIT) for component state, gestures, layout and drag.
- **GSAP** with ScrollTrigger, SplitText and Flip for scroll and timeline scenes. GSAP and all its plugins are free to use under its standard licence; confirm the licence text at install and record it in the dependency inventory.
- No smooth-scroll hijacking library by default. **Decision:** allow Lenis-style smooth scroll on Home only, or not at all (recommended: not at all; it fights keyboard and assistive scrolling).
- All animation code lives in small client islands, loaded lazily; pages stay server components. GSAP loads only on routes that use scroll scenes.
- Pin exact versions, update the lockfile, run `pnpm audit:deps` and `pnpm sbom:generate`.

## 5. Constraints (non-negotiable)

- Tokens only, per `docs/DESIGN_SYSTEM.md` "Rules for agents". Glows and spotlights use existing token families. A new colour or strength is a new named token in `:root` and `.dark` and needs owner approval.
- Motion tokens (durations, easings, distances) are added as CSS variables and documented in the design system's Effects catalog.
- `prefers-reduced-motion: reduce` turns off every non-essential animation; state changes still show instantly.
- No pointer effects on touch devices; no hover-only information.
- Editor and terminal never animate size or position (Playground and Lab rule: keep control dimensions stable). Results animate beside them, not them.
- CSP stays strict: no `unsafe-eval` or inline scripts; animation libraries must run under the nonce policy.
- Performance budget: no animation code in the critical path for LCP; Home animation JavaScript at most 45 KB gzip; Lighthouse performance and accessibility not lower than the current evidence in `docs/evidence/`.
- No lucide `Sparkles` or any sparkle/magic glyph; no em dash in copy.

## 6. Pages

**Tier 1 (rebuild):** Home `/`, course picker `/courses`, course `/course/[courseId]`, module `/module/[id]`, lesson `/lesson/[id]`, Lab hub `/lab`, lesson Lab `/lab/[lessonId]`, quiz hub `/quizzes`, lesson quiz `/quiz/[lessonId]`, exams `/exam/module/[id]` and `/exam/final/[courseId]`, leaderboard `/leaderboard`, dashboard `/dashboard`, navigation and footer.

**Tier 2 (restyle to the new system):** `/certificate` and verify pages, `/xp`, `/achievements`, `/account`, `/playground`, `/reference` pages, `/cheatsheets`, `/search`, `/review`, `/flashcards`, `/bookmarks`, `/notes`, `/files`, `/notifications`, sign-in, sign-up, forgot password.

**Tier 3 (tokens and layout only):** `/admin/*`, `/docs`, `/privacy`, `/terms`.

Navigation: top level Courses, Lab, Quiz, Leaderboard, Playground; secondary menu Reference, Cheat sheets, Review, Flashcards; profile menu Dashboard, XP and level, Certificates, Account, Files.

## 7. Phases

- [ ] **R1 Research and directions.** Redone from the ground up on 2026-11-13 at the owner's request (the 2026-11-07 set and its pick, A Terminal Native, are in git history). **Decision 2026-11-13:** any tool that serves the work may be used (GSAP, Motion, three.js), within section 5's constraints; Mobbin skipped.
  - [x] [Moodboard with attributed screenshots](design/moodboard.md) (public sources, captured with playwright-cli).
  - [x] [Source and licence log](design/SOURCES.md); no third-party components installed in the app.
  - [x] [Three directions](design/directions.md) (Run it, Notebook, Trail), dealt with the taste-skill kit, each with a clickable Home and a working lesson Lab that runs real CPython, both themes, in [the gallery](design/mockups/index.html).
  - [x] Owner pick 2026-11-13: **Run it**, in an award-level cut with smooth scroll, scroll scenes and a three.js hero ([run-it.html](design/mockups/run-it.html)). Approved 2026-11-14: its palette and fonts, warm amber for `highlight`, dark as the default theme, and the Home JavaScript budget.
  - Session tasks and limitations: [R1_REDO_TASKS.md](R1_REDO_TASKS.md).
- [x] **R2 Foundations of the system.** Motion tokens, shared interaction primitives (spotlight card, magnetic button, ripple, counter, reveal), reduced-motion handling, tests for the primitives. Done on branch 2.0 (2026-11-14) with the Run it palette and fonts, Motion React for `CheckDraw` and `Magnetic`, and a `press` utility; see DESIGN_SYSTEM.md, Motion.
- [x] **R3 Shell.** Navigation, footer, page transition, layout grid. Done on branch 2.0 (2026-11-24) with P4; see DESIGN_SYSTEM.md, Shell.
- [x] **R4 Tier 1 pages**, in this order: Home, courses, course, module, lesson, Lab, quiz, exams, leaderboard, dashboard. Each page lands with its visual test update. Rebuilt from scratch on branch 2.0 (2026-11-27) as ten stacked PRs; shared blocks in `src/components/run-it/`; no GSAP, Lenis or three.js (CSS scroll-driven moments instead); visual baselines still to be recorded (see BRANCH_2_0_TASKS.md).
- [x] **R5 Tier 2 pages.** Restyled from scratch on branch 2.0 (2026-11-27) as eleven stacked branches: certificate and verify, achievements, account, playground (frame only), reference and cheat sheets, search, review and flashcards, bookmarks and notes, Drive, notifications, sign-in, sign-up and forgot password. Shared `PageHero`, `Window`, `StatStrip` and `PageHeroSkeleton` in `src/components/run-it/`; `/xp` was already Run it from X5. Visual baselines still to be recorded (see BRANCH_2_0_TASKS.md).
- [x] **R6 Tier 3 pages.** Restyled from scratch on branch 2.0 (2026-11-27) as five stacked branches: privacy and terms (shared `src/components/legal.tsx`), docs, the admin shell and overview, admin learners, admin operations. Tokens and layout only: copy, data reads, actions and test ids unchanged; the kit `PageHeader` is retired in favour of `PageHero` and `SectionHead`. Visual baselines still to be recorded (see BRANCH_2_0_TASKS.md).
- [ ] **R7 Verification.** `pnpm test:a11y`, visual tests, Lighthouse on Home and lesson, reduced-motion pass, keyboard pass, mobile pass; results recorded in `docs/TESTING_EVIDENCE.md`. Harness rebuilt from scratch on branch 2.0 (2026-11-27) as six stacked branches: one route inventory, the axe scan of every page, keyboard, reduced-motion, mobile and Lighthouse specs (pinned `lighthouse` 13.6.0), three fixes found on the way; see ACCESSIBILITY_REPORT.md, R7. Stays open until the passes are run and the visual baselines recorded and looked at.

Ordering with the course plan: R1 and R2 can start now. R3 and R4 start after course plan P2 (one lesson renderer) and P3 (one content source), so pages are rebuilt once.

## 8. Risks

- Heavy motion hurts low-end mobile; enforce the budget and test on a real device.
- Gallery components often carry hard-coded colours and pixel text sizes; every one must be rewritten to tokens before it lands or `tests/theme-tokens.test.ts` fails.
- Scroll scenes can trap keyboard and screen-reader users; content must be readable with motion off.
- Mobbin content is for reference only and is not copied into the repository.
