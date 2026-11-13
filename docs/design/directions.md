# R1 directions

Status: **three directions ready; owner pick pending.** Redone from the ground up on 2026-11-13 (the 2026-11-07 set, whose pick was Direction A Terminal Native, is in git history). Open them in [the gallery](mockups/index.html) (serve `docs/design/mockups` over http; the Labs need a network connection to load Python). Research: [moodboard.md](moodboard.md); sources and licences: [SOURCES.md](SOURCES.md); task list: [../R1_REDO_TASKS.md](../R1_REDO_TASKS.md); executed checks: [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md#addendum-2026-11-13-r1-redo-three-directions).

## How they were made

- **Dealt, not picked.** Each direction's hero, palette, type pairing, nav, footer, close, button look, mark, lit ground, WebGL effect and two moments were dealt with the taste-skill 2.5.1 dealers (`layout/deal.mjs`, `start.mjs deal`, `moments.mjs pick`, `effects.mjs pick`), each with a history so the three differ. Three deals were overridden, each for a stated reason: Direction 2 took the second palette of its deal (the first was a second dark green beside Direction 1); Direction 1's `marquee-row` moment was dealt again (`iris-opens`) because the kit's own checker fails its clipped rail; Direction 3's `painterly-landscape` effect was dealt again (`grain-gradient`) because its script requests a broken `url(#g)`.
- **Same facts everywhere.** Every word comes from the repository: three courses (24, 16 and 15 lessons, with their projects), seven Lab task kinds and six to eight tasks a lesson, nine quiz kinds marked on the server with keys hidden until finalization, XP from quizzes and exams only (Lab practice earns none), four-month seasons with a leaderboard per course, a certificate at 80% on a course's final, CPython 3.14 in the page. Names and numbers inside product windows (leaderboard rows, 1,875 XP) are sample UI, not claims.
- **Working Labs.** Each direction's Lab runs real CPython 3.14 (Pyodide 314.0.5, the runner's version) in a disposable worker: one clean interpreter per run with one more warmed behind it, a 5-second watchdog, Stop, Reset, a hint, Ctrl+Enter, seven task kinds with real tests (prediction and trace-table tasks included). A pass says "Practice saved" and earns no XP, as the app's rule. The mockup has no app origin, cookies or accounts; production keeps the separate runner origin.
- **Both themes.** Every page has a dark and a light set (`?theme=light|dark`, or the toggle in the footer or app bar).

## Direction 1: Run it

Forest green and lime, dark first. The site reads like a good developer tool: the hero is the Lab itself.

| Part | Dealt |
|---|---|
| Hero | `collage`: headline left, the Lab window cut by its lit frame on the right, the tests card passing over it |
| Palette | `forest-pale-lime`: ground #0f1f10, surface #162a17, ink #ffffff, muted #9aa39a, accent #c6f19d; light proposal: ground #f6f7f2, surface #eaede3, ink #0f1f10, muted #535f53, accent #2f6a12 |
| Type | Outfit (display and text) with DM Mono |
| Nav, buttons, mark | nav-cards, pill buttons, wordmark |
| Effect | `silk-folds` behind the hero window |
| Moments | `liquid-type` on the statement "Read it, run it, change it"; `iris-opens` on the quizzes section |
| Close, footer | close-type, footer-dark |
| Lab | three columns: task list, editor, output and tests; the editor never moves |

Strengths: the most direct answer to "what is this": you see code, a run and passing tests in the first second. Risks: dark-first green is a strong brand move; the lime accent needs care on light (the light proposal swaps it for #2f6a12).

## Direction 2: Notebook

Cool grey and cobalt, light first. Calm and editorial: a lesson is a notebook you run as you read.

| Part | Dealt |
|---|---|
| Hero | `centred` (x.ai's hero): pill, centred headline, a lesson notebook window rising out of a lit frame |
| Palette | `cool-grey-cobalt`: ground #eef0f3, surface #e2e5ea, ink #0b0c0e, muted #5d6470, accent #1f2de6; dark proposal: ground #0b0c0e, surface #17181a, ink #eef0f3, muted #9a9ca1, accent #6aa8ff |
| Type | Geist with Geist Mono |
| Nav, buttons, mark | nav-cards, tonal buttons, wordmark |
| Effect | `fluted-glass` behind the hero window |
| Moments | `counter-rolls` on "The Python courses in numbers" (55 lessons, 7 task kinds, 9 question kinds, 80%); `pinned-chapters` walking through one lesson in four steps |
| Close, footer | close-type, footer-columns |
| Lab | one column of cells under a seven-step stepper, a margin note from the lesson |

Strengths: the calmest for long reading; the lesson structure (one idea, two examples, three mistakes, a quiz) is the story. Risks: light-first changes today's dark default; cobalt sits near the "no violet" line: OKLCH hue 267 for the light accent and 257 for the dark one, both under the 270 limit.

## Direction 3: Trail

Night blue and sky, dark first. Progress leads: the path, today's next step and the season.

| Part | Dealt |
|---|---|
| Hero | `split`: headline left; right, today's next step, your season place and the task you left, on a lit frame |
| Palette | `blue-black-cornflower`: ground #0a0d14, surface #131824, ink #e9edf3, muted #8891a1, accent #5ab9fc; light proposal: ground #e9edf3, surface #d7dbe1, ink #0a0d14, muted #4b505a, accent #0b5f99 |
| Type | Manrope with JetBrains Mono |
| Nav, buttons, mark | nav-cards, tonal buttons, the `stack` mark |
| Effect | `grain-gradient` behind the hero windows |
| Moments | `letters-assemble` on "Learn Python by doing it"; `line-carries-colour` into the seasons section |
| Close, footer | close-type, footer-columns |
| Lab | the seven tasks as stops on a trail, editor left, output and tests right, a fixed action bar |

Strengths: the signed-in "today" layer the owner asked for in the first R1 is the hero; seasons and certificates get room. Risks: the most game-like of the three; it must not suggest that Lab practice earns XP (the copy says it does not).

## Mapping onto the app's tokens

All three keep the app's token names (`docs/DESIGN_SYSTEM.md`); adopting one changes values in `src/app/globals.css` only, in both themes, with the owner's approval.

| App token | Direction value |
|---|---|
| `background` | the palette's ground |
| `muted`, `card`, `popover` | the palette's surface (`card` and `popover` may stay a step apart, decided in R2) |
| `foreground`, `muted-foreground` | ink, muted (every muted text in the mockups is 4.5:1 or more; body text 7:1 on the Home pages) |
| `primary` (solid and text) | the accent, per theme |
| `success`, `danger` | the Lab's pass and fail colours in each Lab file (`--ok`, `--bad`) |
| `warning`, `info` | not designed in R1; R2 sets them in the chosen palette |
| `highlight` | today violet (#7c3aed / #a78bfa); the taste rules forbid violet, so R2 replaces it inside the chosen palette (owner decision) |
| `--syn-*` code colours | kept as Catppuccin Latte and Mocha; the Lab lifts comments and, in light, numbers and keywords toward the code ink so they reach 4.5:1 |
| Fonts | each direction replaces Inter (the kit's rules exclude Inter); production self-hosts the two families |

## How each direction carries every later phase

The three share one information architecture, so the pick changes the look, not the plan.

| Phase | What the pick decides |
|---|---|
| R2 motion tokens and primitives | the motion language: D1 crisp and quick (pill press, check draw), D2 soft (fades, rolling figures), D3 travelling (trail, line carrying colour). Durations, easing and the reduced-motion rest state come from the kit's motion layer used here. |
| R3 and P4 shell | the nav type (nav-cards in all three), the footer type, the app bar of the Lab (D1 IDE bar, D2 notebook bar, D3 progress bar). |
| R4 Tier 1 pages | Home is shown; course and module pages reuse the course rows and the path or curriculum visual; the lesson page uses the D2 notebook cells or the D1/D3 code windows; the Lab is shown working; quiz pages use the order-lines card and the nine kinds; exams and the final reuse the quiz screen; leaderboard and dashboard reuse the season stat and the notification list. |
| X5 XP and seasons UI | the season stat card, the "Third this season" notification, the level row and the certificate card are the X5 starting points; XP counts roll (D2 counter-rolls) or step (D1, D3). |
| P6, P7, P8 to P10 content | the Lab mockup already handles all seven task kinds (prediction and trace inputs included); quiz kinds show the order-lines case. |
| R5, R6 Tier 2 and 3 | tokens and type only; nothing in the directions needs page-specific styles there. |
| R7 verification | the same tools: the kit's checker and gate, axe in both themes, keyboard, reduced motion, phone. |

## Technology recommendation (for R2, owner decision)

- **Motion for React** (`LazyMotion` with `m`, about 5 kB to start) for presses, the Lab's pass and fail, layout changes and the quiz order-lines drag with its keyboard path; `MotionConfig reducedMotion="user"`.
- **GSAP with ScrollTrigger**, loaded only on Home, for the one or two scroll moments; nowhere in the app shell.
- **The WebGL ground** as a lazy client island with its still fallback, at most one context on Home.
- **No three.js for now.** None of the pages has a subject with real depth; a 3D scene would be decoration and would break the Home budget (45 KB gzip of animation JavaScript, REDESIGN_PLAN section 5). Revisit for a certificate or season moment if one is ever asked for.
- The mockups load the whole kit: about 80 to 83 KB gzip of JavaScript per Home page (measured by `perf.mjs`). That is not the production number; R2 measures the real islands against the budget.

## Review and acceptance

- [ ] Owner picks one direction (or asks for a mix, named part by part).
- [ ] Owner approves the palette, both themes, and the two font families of the pick.
- [ ] Owner decides the `highlight` replacement and the dark or light default.
