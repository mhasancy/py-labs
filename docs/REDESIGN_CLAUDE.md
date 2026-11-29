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
- **Type.** Recursive (SIL OFL 1.1), drawn for code: one design with a proportional and a monospaced cut, so prose and code look like one hand. Casual is used for margin notes only. It replaces Outfit and DM Mono; the three cuts together are smaller, but a page now loads 70 KB of fonts instead of 64 KB (84 KB where margin notes are shown). Fira Code stays for the code-anatomy activity (owner request).
- **Shape.** Square-shouldered controls with a small radius. No pills.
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
- [x] Baseline Worker and client bundle measurement
- [x] Type: Recursive cuts, licence, `fonts.ts`
- [x] Tokens and CSS: display scale, field, gutter, indent, pointer, minimap, margin note; retire glows and glyph rain
- [x] Kit: button, card, badge, progress, inputs, select, empty state
- [x] Page blocks: page head, section head, window, stat line, exam brief, code window, skeletons
- [x] Shell: header, menus, mobile menu, footer, floating tools, navigation progress, mark and favicon

### Pages (viewport and role checked are recorded in "Coverage")

- [x] Field: `/`, `/courses`, `/course/[id]`, `/module/[id]`
- [x] Gate: `/signin`, `/signup`, `/forgot`, not found, error, global error
- [x] Reader: `/lesson/[id]` and its blocks, `/cheatsheets`, `/cheatsheet/[id]`, `/reference`, `/reference/[category]`, `/reference/[category]/[id]`, `/docs`, `/privacy`, `/terms`
- [x] Bench: `/playground`, `/lab`, `/lab/[lessonId]`, `/lab/module/[moduleId]`, `/quizzes`, `/quiz/[lessonId]`, `/exam/module/[id]`, `/exam/final/[courseId]`, `/exam/placement/[courseId]`, `/review`, `/flashcards`
- [x] Ledger: `/dashboard`, `/leaderboard`, `/xp`, `/achievements`, `/certificate`, `/certificate/[courseId]`, `/certificate/verify`, `/certificate/verify/[id]`, `/notes`, `/files`, `/notifications`, `/account`, `/search`
- [x] Console: `/admin`, learners, users/[id], activity, feedback, files, notifications, recovery, reports
- [x] Overlays and states: mobile menu, More, profile menu, bell, text size, feedback, share, confirm, admin dialogs, cheat sheet dialog, XP toast, level-up, toasts, forced password, name banner, sign-in prompt, loading files

### Verification

- [x] Browser review of every route: guest, learner, admin; 1440, 390 and 360 wide; dark and light; reduced motion
- [x] Journeys: guest to course, sign-up, sign-in to lesson, lesson completion, quiz, Lab, playground Run, input and Stop, save and reopen a file
- [x] Gates: typecheck, lint, unit, security, integration, coverage, docs, verify, e2e, a11y, keyboard, motion, mobile, lighthouse, runner, build:cf, verify:bundle, analyze:bundle, test:worker
- [x] DESIGN_SYSTEM.md, TESTING_EVIDENCE.md, AGENT_LOG.md, ARCHITECTURE.md kit map

## Coverage

Reviewed by eye in a real browser (Chromium, local `next dev` on a seeded synthetic database) unless the row says otherwise. Roles: G guest, L learner (`demo_ali`, `demo_sara`, `demo_karim`, new sign-ups), A admin (`operator`). Viewports: D 1440x900, T 820, M 390 or Pixel 5, N 360. Themes: d dark, l light. "Sweep" is an automated pass over the page in that role: status, one `h1`, console and page errors, sideways overflow, axe (WCAG 2.2 A and AA).

| Route or state | Fixture | Reviewed |
|---|---|---|
| `/` | guest; signed in with 0 and 23 lessons done | G D d l, G M d l, L D d l; sweep G D d l, N d l, L D d l, N d |
| `/courses` | three courses, 0 and 23 lessons done | G D d, L D d; sweep G D d l, N d l |
| `/course/[id]` | all three courses; finished course offers the final | G D d, G M l, L D d l; sweep all three, G D d l, N d l |
| `/module/[id]` | `basics` | L D d, L M d; sweep G D d l, N d l |
| `/lesson/[id]` | `first-program`, `for-loop`, `what-is-python`, a lesson with its own complete button | G D d full page, G M l, L D d, L M l; sweep G D d l, N d l |
| `/cheatsheets`, `/cheatsheet/[id]` | `basics` | G D d; sweep G D d l, N d l |
| `/reference`, `/reference/[category]`, `/reference/[category]/[id]` | `builtins`, `string-methods/split` | G D d; sweep G D d l, N d l |
| `/docs`, `/privacy`, `/terms` | none | G D d; sweep G D d l, N d l |
| `/playground` | idle, run, input wait, Stop, traceback, saved, reopened | G D d, G M d, L D d, L M l, L T d, L 1024 d, L N d; sweep G D d l, N d l |
| `/lab`, `/lab/[lessonId]`, `/lab/module/[id]` | `for-loop`, `basics`; refused prediction | G D d, L D d, L M l; sweep G D d l, N d l |
| `/quizzes`, `/quiz/[lessonId]` | start, question, map, result, review of answers, guest prompt | G D d, G M l, L D d, L M l; sweep G D d l, N d l |
| `/exam/module`, `/exam/final`, `/exam/placement` | `basics`, Foundations (open and passed), Practical | L D d l; sweep G D d l, N d l |
| `/review`, `/flashcards` | empty, 9 due, card flipped | L D d, L M l; sweep G D d l, N d l, L D d l, N d |
| `/dashboard` | new learner, 1 quiz, course finished | L D d l full page, L M d l; sweep L D d l, N d |
| `/leaderboard` | three ranked learners, guest | L D d, L M d; sweep G D d l, N d l, L D d l, N d |
| `/xp`, `/achievements` | 62 XP, 1 badge | L D d, L M d; sweep L D d l, N d |
| `/certificate`, `/certificate/[courseId]` | checks, ready for the final, issued, print media | L D d l, L M d; sweep L D d l, N d |
| `/certificate/verify`, `/certificate/verify/[id]` | form, valid, not valid | G D l; sweep G D d l, N d l |
| `/notes`, `/files` | empty, one note; empty, own files, shared file, upload, refused type | L D d, L M d l; sweep L D d l, N d |
| `/notifications` | empty, broadcast, feedback reply | L D d, L M d; sweep L D d l, N d |
| `/account` | no recovery method, forms, devices | L D l full page, L M d l; sweep L D d l, N d |
| `/search` | empty, 24 results | L D l, L M d; sweep G D d l, N d l |
| `/signin`, `/signup`, `/forgot` | empty, filled, wrong password, methods, admin request, unknown ID | G D d, G M l; sweep G D d l, N d l |
| Not found | `/nope` | G D d; sweep G D d l, N d l |
| `/admin`, learners, activity, feedback, files, notifications, recovery, reports, users/[id] | 10 accounts, 1 feedback, 1 recovery request, 1 report, 1 quarantined file, 2 notifications | A D d, A M d; sweep A D d l, N d |
| Admin, not an administrator | unit test (`tests/page-smoke.test.tsx`), e2e | not photographed |
| Mobile menu, More, profile menu, bell, notification detail | guest, learner | G M l, L M l, L D d |
| Text size, feedback form and its sent state, back to top | none | L D d |
| Share, delete, report dialogs | own file, shared file | L D d, L M l |
| Admin dialogs: username, name (both modes), ban, delete, reply | `sample_alpha` | A D d |
| XP toast | lesson completed, quiz finished | L D d, L M l |
| Level-up card | none reached a new level in the review | built, covered by unit tests only |
| Forced password upgrade, forced name banner | `?upgrade_password=1`, `demo_karim` | L D d |
| Loading files (19) | unit test (`tests/skeletons.test.ts`); not held on screen | not photographed |
| `error.tsx`, `global-error.tsx` | an error cannot be raised from a fixture without changing code; `global-error.tsx` is allowlisted and unchanged | not exercised |
| Google sign-in, SMS delivery to a real number, Turnstile | need provider keys | not exercised |
| Reduced and paused motion | `pnpm test:motion` | automated, see TESTING_EVIDENCE |

## Screenshots

`V:/projects/py-labs-redesign-claude/.visual-baseline/redesign-claude/` (gitignored, stays with the worktree):

| Folder | What |
|---|---|
| `before/` | 13 pages of the unmodified base |
| `after/` | 144 pages of the production build: guest, learner and admin; `d` 1440x900 and `m` 390x844; `d` dark and `l` light |
| `home-scroll/` | Home, full page and six scroll positions |
| `journey-desktop-dark/`, `journey-phone-light/` | The journeys, step by step |
| `states-dark/`, `states-light/` | Certificate, forms, dialogs, admin with data, menus |
