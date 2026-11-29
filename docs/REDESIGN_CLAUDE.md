# PyLabs redesign: Trace

Branch `redesign-claude`, created from `feat/cleanup-leftovers` at `c8d91b49994ef1ccc5e7d6dd8bf7b33aa48233aa` in the isolated worktree `V:/projects/py-labs-redesign-claude`. Nothing is pushed, deployed or merged. Executed results go to [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

## What the audit found (2026-11-29, unchanged code, local fixture)

1. One template everywhere: an eyebrow, a 36px heading and a lede in a rounded card, then more rounded cards inside cards. A lesson, a settings form and the rankings read alike.
2. The work starts late. The playground hero takes a third of a laptop screen before the editor; on a phone the editor starts below the fold. Lab, quiz and exam pages do the same.
3. Nothing shows where you are. Progress is a set of unrelated bars and counters. The course page repeats the same module card eighteen times.
4. Decoration competes with code: a matrix-rain glyph field behind hero text, radial glows, gradient headings, a typing search placeholder, hover lift on cards that are not links.
5. Three floating round buttons sit on top of content on every page.

## Direction

A Python program is read one line at a time, and the fastest way to learn it is to trace it by hand. The redesign uses the parts of a trace as its whole visual system.

| Part of a trace | What it becomes in the interface | Rule |
|---|---|---|
| The pointer | One solid wedge that marks the current thing: the current section in the nav, the current lesson in a course, the current question, the next step on a dashboard | One pointer per view, always the thing to do now |
| The gutter | A numbered rail on the left of every ordered list | Numbers only where order is real: lessons, questions, ranks, steps |
| The indent | What belongs to a heading is indented under it and held by one vertical guide, instead of being boxed in a card | A box is kept for things that are windows: editors, output, dialogs, forms |
| The minimap | Each lesson is one line, its length the study time, indented under its module. It is drawn from the real curriculum | The one picture of the course: Home, courses, course, dashboard, profile |
| The margin note | A handwritten-feeling cut for hints and remarks beside the work | Short human remarks only, never labels or data |

- **Colour.** The approved Run it tokens, unchanged. The change is proportion: the public site opens on a full-bleed `primary` field (lime in dark, forest in light) instead of a dark card with a lime accent. Course identity uses `primary`, `highlight` and `info` as first, second and third category.
- **Type.** Recursive (SIL OFL 1.1), drawn for code: one design with a proportional and a monospaced cut, so prose and code look like one hand. Casual is used for margin notes only. It replaces Outfit, DM Mono and Fira Code and is smaller.
- **Shape.** Square-shouldered controls with a small radius. Pills only for filters and statuses.
- **Motion.** The pointer moves to the line that is current. Scroll-driven motion on the public pages only; reading, coding, assessments and admin stay still. No new dependency: CSS, the existing motion primitives and React's own `ViewTransition`.

## Densities

| Family | Pages | Composition |
|---|---|---|
| Field | Home, courses, course, sign-in, sign-up, recovery, not found | Full-bleed colour fields, display type, one large object |
| Reader | Lesson, cheat sheets, reference, docs, privacy, terms | Left rail with the pointer, one measure of text, notes in the right margin |
| Bench | Playground, Lab, quiz, exams, review, flashcards | Work at the top of the screen, thin title bar, no hero |
| Ledger | Dashboard, rankings, XP, achievements, certificates, notes, files, notifications, account, search | Compact title, rows and tables, figures in line |
| Console | Admin | Sidebar, compact title, tables |

## Task list

### Foundations

- [x] Worktree, branch, dependencies, seeded fixture, baseline screenshots
- [ ] Baseline Worker and client bundle measurement
- [ ] Type: Recursive cuts, licence, `fonts.ts`
- [ ] Tokens and CSS: display scale, field, gutter, indent, pointer, minimap, margin note; retire glows and glyph rain
- [ ] Kit: button, card, badge, progress, inputs, select, empty state
- [ ] Page blocks: page head, section head, window, stat line, exam brief, code window, skeletons
- [ ] Shell: header, menus, mobile menu, footer, floating tools, navigation progress, mark and favicon

### Pages (viewport and role checked are recorded in "Coverage")

- [ ] Field: `/`, `/courses`, `/course/[id]`, `/module/[id]`
- [ ] Gate: `/signin`, `/signup`, `/forgot`, not found, error, global error
- [ ] Reader: `/lesson/[id]` and its blocks, `/cheatsheets`, `/cheatsheet/[id]`, `/reference`, `/reference/[category]`, `/reference/[category]/[id]`, `/docs`, `/privacy`, `/terms`
- [ ] Bench: `/playground`, `/lab`, `/lab/[lessonId]`, `/lab/module/[moduleId]`, `/quizzes`, `/quiz/[lessonId]`, `/exam/module/[id]`, `/exam/final/[courseId]`, `/exam/placement/[courseId]`, `/review`, `/flashcards`
- [ ] Ledger: `/dashboard`, `/leaderboard`, `/xp`, `/achievements`, `/certificate`, `/certificate/[courseId]`, `/certificate/verify`, `/certificate/verify/[id]`, `/notes`, `/files`, `/notifications`, `/account`, `/search`
- [ ] Console: `/admin`, learners, users/[id], activity, feedback, files, notifications, recovery, reports
- [ ] Overlays and states: mobile menu, More, profile menu, bell, text size, feedback, share, confirm, admin dialogs, cheat sheet dialog, XP toast, level-up, toasts, forced password, name banner, sign-in prompt, loading files

### Verification

- [ ] Browser review of every route: guest, learner, admin; 1440, 390 and 360 wide; dark and light; reduced motion
- [ ] Journeys: guest to course, sign-up, sign-in to lesson, lesson completion, quiz, Lab, playground Run, input and Stop, save and reopen a file
- [ ] Gates: typecheck, lint, unit, security, integration, coverage, docs, verify, e2e, a11y, keyboard, motion, mobile, lighthouse, runner, build:cf, verify:bundle, analyze:bundle, test:worker
- [ ] DESIGN_SYSTEM.md, TESTING_EVIDENCE.md, AGENT_LOG.md, ARCHITECTURE.md kit map

## Coverage

Filled in while reviewing. Roles: G guest, L learner, A admin. Viewports: D 1440, M 390, N 360. Themes: d dark, l light.

| Route or state | Fixture | Reviewed |
|---|---|---|
