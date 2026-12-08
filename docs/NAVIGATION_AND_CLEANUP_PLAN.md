# Navigation, sessions, messages and notes plan (2026-12-07)

Owner request of 2026-12-07, planned by Claude Code (Opus 5.5). Nothing in this plan is built yet. Any agent can pick up any phase from this file alone: each phase lists its branch, model, effort, files, steps, done criteria and rollback. Tick the checklist at the bottom as phases land.

## 0. Rules every agent follows here

Copy this block into every subagent prompt.

- Read `AGENTS.md`, `CLAUDE.md` and, for any UI change, `docs/DESIGN_SYSTEM.md` sections "Rules for agents", "Speed" and "Definition of done" before editing.
- Never commit to `main`. One branch per phase (names below), merged by PR with green CI.
- Before any library or framework call (Next, React, Drizzle, OpenNext, Wrangler, Workers bindings, lucide, Vitest), query Context7 for the version pinned in `package.json`; for Next the installed docs in `node_modules/next/dist/docs/` win.
- Task list: tick this file's checklist and keep a task list in your `docs/AGENT_LOG.md` entry, updated after each finished task.
- Add one `docs/AGENT_LOG.md` entry per phase (template inside that file). Executed results go only to `docs/TESTING_EVIDENCE.md`.
- No em dash (U+2014) anywhere. No lucide `Sparkles` or similar icons. Colours, text and space only from the design tokens.
- Migrations are immutable once applied. New ones take the numbers reserved in this plan.
- Owner verification preference: no browser checks, no Playwright, no full Vitest, no coverage runs by agents. Allowed: `pnpm typecheck`, `pnpm lint --max-warnings=0` and the specific Vitest files you touched (`pnpm test <file>`). CI on the PR runs everything else. Record anything not run as "not run".

## 1. What the owner asked for

1. Navigation: labs belong in the Lab section only (module capstones and lesson labs), not on module pages. URLs must say what kind of page you are on and which course you are in. Rearrange quizzes or anything else that helps navigation, and report it.
2. Session cookie: 30 days, renewed automatically while the learner uses the site, so an active learner never signs in again. No 2036 expiry.
3. Phone (SMS) recovery: switch off for now; switch back on later when the owner asks.
4. Leaderboard: refresh every 4 hours.
5. Drive uploads: up to 10 files at a time, 25 MB in total per upload batch, allowed file types only.
6. Remove every part of the notification system (pages, bell, APIs, queries, tables, tests), and with it the old pre-ledger XP records (`user_notification_xp` and the other per-source XP tables), so nothing is stored or read for them. Replace it with one-time messages: the owner sends a message (mainly as a reply to feedback); the learner sees it once in a modal after signing in or on the next page; it closes on Close or after a few seconds and never shows again. No notification page, no bell in the header.
7. Notes: move note writing out of the lesson page into a dock button and modal like Feedback. The modal picks the page's context (for example the current lesson). The notes page lists every note and edits them in the same modal.
8. Lesson-wise pages: every lesson has its own Lab page and its own Quiz page (like `/lab/what-is-python` today), at lesson-wise URLs, and a learner can move between a lesson's reading, Lab and Quiz directly.
9. Rename "Docs" to "Guide", URL `/docs` to `/guide`.
10. Cut server calls: all 13 cuts S1 to S13 the owner approved on 2026-12-07 (Phase 8).

## 2. What exists today (findings)

| # | Finding | Where |
|---|---|---|
| F1 | The module page renders all module Lab tasks inline with `<ModuleLabs>`; the same component is the body of the module Lab page, so labs appear twice. | `src/app/module/[id]/page.tsx:228-237`, `src/app/lab/module/[moduleId]/page.tsx:111` |
| F2 | Course ids carry a version suffix and module, lesson, quiz and exam URLs do not name the course. Quiz breadcrumbs point at the module page. The module Lab breadcrumb skips the course. | ids `python-foundations-v1`, `practical-python-v1`, `python-in-depth-v1`; `src/app/quiz/[lessonId]/page.tsx:57-61`; `src/app/lab/module/[moduleId]/page.tsx:72` |
| F3 | Current routes: `/course/{courseId}`, `/module/{moduleId}`, `/lesson/{slug}`, `/quiz/{lessonId}`, `/exam/module/{moduleId}`, `/exam/final/{courseId}`, `/exam/placement/{courseId}`, `/lab`, `/lab/{lessonId}`, `/lab/module/{moduleId}`, `/certificate`, `/certificate/{courseId}`, `/certificate/verify/{id}`, `/cheatsheet/{moduleId}`. Path helpers: `src/lib/course-url.ts`, `src/lib/lesson-url.ts`, `labLessonHref` in `src/lib/lab-tasks.ts`. About 150 call sites in about 40 source files, plus about 60 test and script files, use these paths. Lesson content JSON contains no hard-coded site links. | `src/app/**`, `next.config.ts:85-135` |
| F4 | The session lives 3650 days (cookie `maxAge` and DB `expires_at`), hence 2036. The DB also refuses a session idle for 90 days. The cookie is never renewed. Admin sessions stay 8 h absolute and 30 min idle. | `src/lib/session.ts:31,101-109`; `src/db/queries/sessions.ts:22,32-50,61-93` |
| F5 | Phone recovery: SMS gateway `src/lib/sms.ts`; actions `startPhoneVerification` (`src/app/actions/auth.ts:317`), `confirmPhoneVerification` (:367), `removeMyPhone` (:422), `startRecovery` returns `phone` (:558), `sendRecoveryPhoneCode` (:631), `confirmRecovery` (:721). UI: `src/app/account/page.tsx:267-284`, `src/components/phone-form.tsx`, `src/components/forgot-form.tsx:189,307`, `src/app/dashboard/page.tsx:57`. No on/off switch exists. | |
| F6 | Leaderboard snapshot buckets are 2 hours; the page copy says "every 2 hours". | `src/db/queries/analytics.ts:227,232,349`; `src/app/leaderboard/page.tsx:92,133` |
| F7 | Uploads: `MAX_FILE_BYTES` 10 MiB, 100 MiB per learner, 30 uploads per hour. The raw upload route takes one file per request. The uploader sends only `files[0]`. "10 MiB" is written in about 15 UI and doc places. | `src/lib/storage.ts:5,8,17`; `src/app/api/files/upload/route.ts`; `src/components/file-uploader.tsx:153` |
| F8 | Notifications: the header loads the notification feed on every signed-in page (D1 reads on every page). Tables from migrations 0004, 0005, 0007; `user_notification_xp` (0018) is a pre-ledger XP table with a foreign key to `notifications`. The admin feedback reply goes through `adminSendFeedbackSolutionAction`. `ensureVersionNotification` has no caller. | `src/components/shell/site-header.tsx:14,19,47-57,103`; `src/app/actions/notifications.ts:68`; `src/components/admin-feedback-solution-modal.tsx:15` |
| F9 | Notes: table `notes(user_id, lesson_id, body)` unique per user and lesson. The lesson page reads the note on every signed-in view and renders `NoteEditor` under the lesson. `/notes` lists notes and links back to lessons. | `migrations/0001_initial_schema.sql:129`; `src/app/lesson/[id]/page.tsx:7,23,77,133`; `src/app/notes/page.tsx`; `src/components/notes-list.tsx` |
| F10 | The Feedback button pattern to copy: a dock trigger drawn with the page, the panel code loaded on intent through `OnIntent`. | `src/components/feedback-button.tsx`, `src/components/dock-triggers.tsx`, `src/components/feedback-panel.tsx`, dock in `src/app/layout.tsx:222-226` |
| F11 | Staging runs on the Workers Free plan with its 10 ms CPU cap, so per-request work matters. A list of hundreds of `next.config` redirects is matched on every request; per-path redirect handlers cost nothing until an old URL is hit. | memory of 2026-11-30 staging 503s |
| F12 | Pre-ledger XP tables `user_xp_events`, `user_one_time_rewards`, `user_notification_xp`, `user_worked_example_records`, `user_name_penalties` have no reader or writer in `src/` or `script/` except their Drizzle definitions in `src/db/learning-schema.ts`. Their last trigger (`user_xp_event_apply`) was dropped by migration 0031. Their awards were copied into `xp_ledger` by 0030 and frozen in `xp_award_baseline` by 0031, so lifetime XP does not depend on them. `user_notification_xp` has a foreign key to `notifications`. | `migrations/0018_xp_and_timers.sql`, `0030_xp_ledger.sql:164-170`, `0031_xp_award_paths.sql:24,70-116` |
| F13 | All 60 lessons have both Lab tasks (`labIndex`) and a quiz. 12 of 18 modules have a cheat sheet. | `src/content/bundle.json` |
| F14 | The help page is `/docs`, titled "Documentation & User Guide", with "Docs" in the nav and footer. | `src/app/docs/page.tsx`, `src/components/docs-client.tsx`, `DOCS_NAV` in `src/components/shell/nav-items.ts`, `src/components/shell/site-footer.tsx`, `src/lib/flow.ts` |

## 3. Owner decisions (defaults the agents use unless the owner changes them)

| # | Decision | Default |
|---|---|---|
| D1 | URL scheme | Section first, then course, module, lesson (table in Phase 1). The first segment says the kind of page: `/courses`, `/labs`, `/quizzes`, `/certificates`, `/cheatsheets`. |
| D2 | Course slug in URLs | The id without `-v1`: `python-foundations`, `practical-python`, `python-in-depth`. Stored ids (XP, attempts, certificates) do not change. |
| D3 | Old URLs | Every old URL answers with a permanent 308 redirect to its new URL, forever. `/certificate/verify/{id}` does not move, because issued certificates print it. |
| D4 | Module page | Lessons only, plus a "Module Lab" button and a "Module quizzes" button. The checklist keeps a count of Lab tasks passed without listing them. |
| D5 | Nav labels | "Labs" and "Quizzes" to match the URLs. |
| D6 | Session length | 30-day sliding window. Every visit pushes expiry to 30 days ahead, so an active learner never signs in again. A learner away more than 30 days signs in once. Existing sessions get at least 30 days from deploy (no surprise sign-outs). |
| D7 | Phone recovery switch | A code constant, off. Stored phone numbers stay, so switching it back on restores every learner's number. |
| D8 | Uploads (owner, 2026-12-07) | Up to 10 files per upload batch and 25 MiB (26,214,400 bytes, shown as "25 MB") in total per batch, so one file can be at most 25 MiB. Files go one after another, one request each. Only the 56 allowed extensions; the executable-prefix rejection stays (there is no malware scanning). Per-learner storage stays 100 MiB. |
| D9 | Message modal | Shows once, after sign-in or on the next page load. Closes on Close, Escape, or after 10 seconds; the timer pauses while the pointer is over it or focus is inside (WCAG 2.2.1). Marked as shown the moment it is fetched, so it never shows twice. |
| D10 | Who sends messages | The owner, from the admin feedback page as a reply to that feedback. A "Send message" button on the admin user page is optional (Phase 6, step 11). |
| D11 | Old notification and pre-ledger XP data (owner, 2026-12-07) | Drop all of it in migration 0037: `notification_reads`, `notification_dismissals`, `user_notification_xp`, `notifications`, and the other pre-ledger XP tables `user_xp_events`, `user_one_time_rewards`, `user_worked_example_records`, `user_name_penalties`. The owner confirmed this on 2026-12-07, which replaces the AGENTS.md wait of one full season. Lifetime XP, the ledger, seasons and `xp_award_baseline` are untouched (finding F12). The drop is permanent; take a D1 Time Travel bookmark before applying it. |
| D12 | Note contexts | Lesson pages, lesson quizzes and lesson Labs: the lesson. Module, module Lab and module exam pages: the module. Course, final and placement pages: the course. Anywhere else: one "General" note. The modal can switch between the page's context and General. The Notes dock button shows only when signed in. |
| D13 | Help page name | "Guide" in the nav and footer, page title "Guide: how to use PyLabs", URL `/guide`; `/docs` answers 308 to `/guide`. |
| D14 | Lesson-wise pages | Each of the 60 lessons has three pages: reading (`/courses/...`), Lab (`/labs/...`) and Quiz (`/quizzes/...`), same course, module and lesson segments in each. All three show one shared "Read, Lab, Quiz" switch for that lesson. Module-wise: module page, module Lab (lesson drills plus capstone), module exam, cheat sheet. |
| D15 | Text size saving (S10) | Keep the account copy, but save it once, 2 seconds after the last click, instead of on every click. The device copy (localStorage and cookie) still updates at once. |
| D16 | Rate limit of lesson views (S4) | Lesson-view updates move to the Workers rate-limit binding (approximate, no D1). They award no XP, so the AGENTS.md rule that the learning account budget stays an exact D1 count keeps applying to completions, quizzes and practice saves only. |
| D17 | Activity stamps (S9) | Learner session `last_seen_at` is written at most every 15 minutes; admin sessions keep 5 minutes (their 30-minute idle limit needs it). Account `users.last_seen_at` is written at most once a day; admin pages show "last seen" as a date. |

## 4. Order, parallel work, model and effort

| Phase | Branch | Model | Effort | Can run beside |
|---|---|---|---|---|
| 0 Setup | none | Haiku 5.5 | low | |
| 1 Navigation and URLs (1a to 1d, in order) | `feat/section-urls` | Opus 5.5 | 1a xhigh, 1b to 1d high | 2, 3, 4, 5, 6 |
| 2 Session 30-day sliding cookie | `feat/session-30-day` | Opus 5.5 | high | 1, 3, 4, 5 |
| 3 Phone recovery pause | `feat/phone-recovery-pause` | Sonnet 5.5 | medium | 1, 2, 4, 5 |
| 4 Leaderboard every 4 hours | `feat/leaderboard-4h` | Haiku 5.5 | low | all |
| 5 Up to 10 files, 25 MB per batch | `feat/drive-multi-upload` | Sonnet 5.5 | high | 1, 2, 3, 4 |
| 6 Remove notifications and pre-ledger XP tables, add one-time messages | `feat/one-time-messages` | Opus 5.5 | high | 1, 2, 3, 4, 5 |
| 7 Notes dock and modal | `feat/notes-dock` | Sonnet 5.5 | high | after 1 and 6 merge |
| 8a Server-call cuts, independent (S7, S8, S10, S11, S12) | `perf/server-calls-jobs` | Sonnet 5.5 | high | all |
| 8b Server-call cuts, page and session (S3, S4, S5, S6, S9, S13) | `perf/server-calls-pages` | Opus 5.5 | high | after 1, 2 and 4 merge |
| 9 Final docs pass and review | `chore/nav-cleanup-docs` | Sonnet 5.5 (review with `/code-review high`) | medium | last |

Notes on order:

- The owner named navigation first, so Phase 1 starts first. It moves most route files, so Phase 7 (which edits the lesson page) waits for it.
- Phases 2, 3, 4 and 5 touch different files from Phase 1 and from each other; they may run at the same time in separate worktrees. Only `docs/AGENT_LOG.md`, `AGENTS.md` and `docs/TESTING_EVIDENCE.md` collide; on rebase keep both entries.
- Phase 6 and Phase 1 both edit `tests/verification/routes.ts` and `tests/page-smoke.test.tsx`; whichever merges second rebases and keeps both changes.
- Phase 7 and Phase 6 both add to the dock and layout in `src/app/layout.tsx`; run 7 after 6.
- S1 is done by Phase 6 and S2 by Phase 7; Phase 8 does the other eleven. 8b waits for Phase 1 (it edits the moved learning pages), Phase 2 (both edit `getSessionUser`) and Phase 4 (both edit the leaderboard page).
- Reserved migration numbers: `0036_session_thirty_days.sql` (Phase 2), `0037_learner_messages.sql` (Phase 6) and `0038_drop_leaderboard_cache.sql` (Phase 8a). If one is dropped, do not reuse its number for something else.

Kickoff prompt for any phase (fill in the number):

> Execute Phase N of `docs/NAVIGATION_AND_CLEANUP_PLAN.md` on branch `<branch>`. Follow section 0 of that file. Use the owner decisions in section 3 as given. Tick the phase's tasks in the checklist at the bottom, add the AGENT_LOG entry, push the branch and open a PR. Do not run browser, e2e or full test suites.

---

## Phase 0: Setup (Haiku 5.5, low)

1. `git switch main && git pull`. Confirm the tree is clean except `next-env.d.ts` (generated, leave it).
2. Create each phase branch from fresh `main` when that phase starts, not all at once.
3. If phases run in parallel, use one git worktree per phase.

---

## Phase 1: Navigation and URLs (Opus 5.5; 1a xhigh, 1b to 1d high)

### Target URL map

| Page | Old URL | New URL |
|---|---|---|
| Course list | `/courses` | `/courses` (unchanged) |
| Course | `/course/python-foundations-v1` | `/courses/python-foundations` |
| Module | `/module/basics` | `/courses/python-foundations/basics` |
| Lesson | `/lesson/introduction-to-python` | `/courses/python-foundations/basics/introduction-to-python` |
| Lab hub | `/lab` | `/labs` |
| Course Labs (new) | none | `/labs/python-foundations` |
| Module Lab: lesson drills and capstone | `/lab/module/basics` | `/labs/python-foundations/basics` |
| Lesson Lab | `/lab/what-is-python` | `/labs/python-foundations/basics/introduction-to-python` |
| Quiz hub | `/quizzes` | `/quizzes` (unchanged) |
| Course quizzes (new) | none | `/quizzes/python-foundations` |
| Module quizzes (new) | none | `/quizzes/python-foundations/basics` |
| Lesson quiz | `/quiz/what-is-python` | `/quizzes/python-foundations/basics/introduction-to-python` |
| Module exam | `/exam/module/basics` | `/quizzes/python-foundations/basics/exam` |
| Course final | `/exam/final/python-foundations-v1` | `/quizzes/python-foundations/final-exam` |
| Placement exam | `/exam/placement/practical-python-v1` | `/quizzes/practical-python/placement-exam` |
| Certificates list | `/certificate` | `/certificates` |
| Course certificate | `/certificate/python-foundations-v1` | `/certificates/python-foundations` |
| Certificate check | `/certificate/verify/{id}` | unchanged (printed on issued certificates) |
| Cheat sheet | `/cheatsheet/basics` | `/cheatsheets/python-foundations/basics` |
| Help | `/docs` | `/guide` |

Lesson-wise view of the same map (D14), for one lesson:

| Lesson page | URL |
|---|---|
| Read | `/courses/python-foundations/basics/introduction-to-python` |
| Lab | `/labs/python-foundations/basics/introduction-to-python` |
| Quiz | `/quizzes/python-foundations/basics/introduction-to-python` |

All 60 lessons get all three (finding F13). The module index pages (`/labs/{course}/{module}`, `/quizzes/{course}/{module}`) list the module's lessons one row each, linking to that lesson's Lab or Quiz.

Rules behind the map:

- Every prefix of a URL is a real page, so a learner can trim the URL and land somewhere useful.
- Lessons use the reader slug from `lessonSlug()` (`introduction-to-python`), modules their id, courses the D2 slug.
- Reserved words `exam`, `final-exam`, `placement-exam` can never be a module id or lesson slug; a test enforces it.
- These are display paths only. Quiz targets (`lesson:<id>`, `module:<id>`, `final:<courseId>`), XP ledger keys, progress keys, certificate `course_id` values and note keys do not change.

### Phase 1a: route foundations, courses, modules, lessons (xhigh)

1. Context7 / installed docs: dynamic segments, `generateStaticParams` for nested segments, `notFound`, `permanentRedirect`, route handlers (`route.ts`) returning a 308, `revalidatePath` with a dynamic route pattern.
2. Pure path builders in `src/lib/course-url.ts` (no curriculum import, safe in client code):
   - `COURSE_SLUGS` constant map `{ "python-foundations-v1": "python-foundations", ... }`, `courseSlug(courseId)`, `courseIdFromSlug(slug)`.
   - `courseHref(courseId)`, `moduleHref(courseId, moduleId)`, `lessonHref(courseId, moduleId, lessonId)` (uses `lessonSlug`), `labsHref(courseId?)`, `moduleLabHref(courseId, moduleId)`, `lessonLabHref(courseId, moduleId, lessonId)`, `quizzesHref(courseId?, moduleId?)`, `lessonQuizHref(...)`, `moduleExamHref(...)`, `finalExamHref(courseId)`, `placementHref(courseId)`, `certificatesHref(courseId?)`, `cheatSheetHref(courseId, moduleId)`.
   - Move `lessonSlug` here or keep `src/lib/lesson-url.ts` re-exporting it; delete the one-argument `lessonHref` once no caller remains.
3. Server-side resolvers in a new `src/lib/routes.ts` (`import "server-only"`, may import `@/content`):
   - `pathForLesson(lessonId)`, `pathForModule(moduleId)`, `pathForLessonQuiz(lessonId)`, `pathForModuleExam(moduleId)`, `pathForLessonLab(lessonId)`, `pathForModuleLab(moduleId)`, `pathForCheatSheet(moduleId)`: each looks up course and module and calls the pure builder.
   - `resolveCourse(slug)`, `resolveModule(courseSlug, moduleId)`, `resolveLesson(courseSlug, moduleId, lessonSlug)`: return the objects only when they belong together and the course is released, else `undefined`.
   - Client components never import this file. Server pages compute hrefs and pass them to client components as props (AGENTS.md forbids curriculum imports in client code at any depth).
4. Move pages with `git mv` (keeps history):
   - `src/app/course/[courseId]/page.tsx` to `src/app/courses/[course]/page.tsx`
   - `src/app/module/[id]/page.tsx` to `src/app/courses/[course]/[module]/page.tsx`
   - `src/app/lesson/[id]/page.tsx` to `src/app/courses/[course]/[module]/[lesson]/page.tsx`
   - In each: read the new params, resolve with step 3, `notFound()` on a mismatch. If the lesson or module exists under a different course or module (a hand-edited URL), `permanentRedirect` to its canonical path. Keep `generateStaticParams` (nested params now) and keep `dynamicParams` as each page had it.
   - Breadcrumbs: Courses, course name, module title, lesson title, every link from the new builders.
   - New server component `src/components/lesson-switch.tsx` (no client code): three links "Read", "Lab", "Quiz" for one lesson, the current one marked with `aria-current="page"`, built from the pure builders with the course, module and lesson passed in. Rendered under the hero of the lesson page here, and of the lesson Lab and lesson Quiz pages in 1b and 1c. Design tokens only; it follows the existing `tab` link style used by the Lab and Quiz hubs (`src/app/quizzes/page.tsx:137`). The lesson outro keeps its own buttons.
5. Old URL redirects as route handlers, not a `next.config` list (finding F11):
   - New `src/lib/legacy-routes.ts` (server-only): `legacyRedirect(request, newPath)` returns `Response.redirect(new URL(newPath + search, request.url), 308)`, keeping the query string; unknown ids redirect to the section hub (`/courses`, `/labs`, `/quizzes`) instead of 404.
   - Old folders keep only a `route.ts` with `GET` and `HEAD`: `src/app/course/[courseId]/route.ts`, `src/app/module/[id]/route.ts`, `src/app/lesson/[id]/route.ts` (also handles `what-is-python` and every `MERGED_LESSONS` id, pointing straight at the final URL with no chain).
   - In `next.config.ts` remove the `/lesson/what-is-python` and merged-lesson redirects (now handled by the route handler) and point `/course` at `/courses/python-foundations` (keep it temporary, keep `DEFAULT_COURSE_PATH` equal; a test checks that).
6. Revalidation: `src/lib/lesson-completion.ts:56-59` and `src/actions/quiz-submit.ts:37` use the new route patterns (`revalidatePath("/courses/[course]/[module]/[lesson]", "page")` and so on). Grep every `revalidatePath(` for old paths.
7. Replace every old-path link for courses, modules and lessons in `src/` with the builders (grep `` `/module/ ``, `"/module/`, `lessonHref(`, `courseHref(`, `/course/`). Client components get the href as a prop.
8. Tests: new `tests/routes.test.ts` covering builders, slug map completeness against `COURSES`, reserved words, resolvers (good path, wrong module, wrong course, unreleased course) and legacy redirect targets for every course, module, lesson and merged lesson. Update the page-smoke and route tests that name these paths.

Done when: every course, module and lesson page answers at its new URL; every old URL returns 308 to the new one; no old literal path remains in `src/` for these three page kinds.

### Phase 1b: Labs section and the module page (high)

1. `git mv src/app/lab src/app/labs` (hub `page.tsx`, `loading.tsx`), then:
   - `src/app/labs/module/[moduleId]/page.tsx` to `src/app/labs/[course]/[module]/page.tsx`
   - `src/app/labs/[lessonId]/page.tsx` to `src/app/labs/[course]/[module]/[lesson]/page.tsx`
   - New `src/app/labs/[course]/page.tsx`: the hub's content filtered to one course (extract the hub body into a server component that takes an optional course).
2. Breadcrumbs: Labs, course, module, lesson. Prev/next stays inside the Labs section (previous and next lesson Lab, in course order). The lesson Lab page renders `<LessonSwitch>` with "Lab" current. The module Lab page lists its lessons one row each (lesson drills) above the capstone tasks, each row linking to that lesson's Lab.
3. Module page (`src/app/courses/[course]/[module]/page.tsx`): delete the inline `<ModuleLabs>` block and the `passedLabs` data it needs. Keep the "Module Lab" button (to `/labs/{course}/{module}`), add a "Module quizzes" button (to `/quizzes/{course}/{module}`), keep the checklist row "Module Labs passed" as a count. Drop the `showPracticeLink` prop from `ModuleLabs` if no caller needs it.
4. Course page: the per-module Lab link points at the new module Lab URL; no lab tasks render there.
5. Lesson outro (`src/components/lesson-outro.tsx`): receives quiz, Lab and cheat-sheet hrefs as props from the lesson page.
6. Legacy handlers: `src/app/lab/route.ts` (to `/labs`, keeps `?kind=`), `src/app/lab/[lessonId]/route.ts`, `src/app/lab/module/[moduleId]/route.ts`. Update `next.config.ts` `/practice` and `/practice/:moduleId` to the final URLs (the module one becomes a route handler at `src/app/practice/[moduleId]/route.ts` because it needs the course).
7. `src/lib/lab-tasks.ts`: replace `labLessonHref` with the new builders.

### Phase 1c: Quizzes section (high)

1. Move with `git mv`:
   - `src/app/quiz/[lessonId]/page.tsx` to `src/app/quizzes/[course]/[module]/[lesson]/page.tsx`
   - `src/app/exam/module/[id]/page.tsx` to `src/app/quizzes/[course]/[module]/exam/page.tsx`
   - `src/app/exam/final/[courseId]/page.tsx` to `src/app/quizzes/[course]/final-exam/page.tsx`
   - `src/app/exam/placement/[courseId]/page.tsx` to `src/app/quizzes/[course]/placement-exam/page.tsx`
2. New index pages built from the `/quizzes` hub body: `src/app/quizzes/[course]/page.tsx` (that course's lesson quizzes, module exams, final, placement) and `src/app/quizzes/[course]/[module]/page.tsx` (the module's lesson quizzes and its exam).
3. Breadcrumbs: Quizzes, course, module, then "Lesson quiz", "Module exam", "Final exam" or "Placement exam". Nothing in the quiz section links to the module reading page except a plain "Read the lesson" or "Open the module" action. The lesson quiz page renders `<LessonSwitch>` with "Quiz" current; prev/next goes to the previous and next lesson quiz.
4. Legacy handlers: `src/app/quiz/[lessonId]/route.ts` (merged lesson ids too), `src/app/exam/module/[id]/route.ts`, `src/app/exam/final/[courseId]/route.ts`, `src/app/exam/placement/[courseId]/route.ts`; keep the `next.config.ts` `/exam/final` to `/quizzes` redirect.
5. Server Actions that finalize attempts keep their target ids; only the hrefs they return or revalidate change (`src/actions/quiz-submit.ts`, `finalAttemptHref` in `src/lib/course-catalog.ts`, review links in `src/app/review`).
6. SEO: `NOINDEX_PATH_PREFIXES` in `src/lib/seo.ts` matches whole segments. Keep `/quizzes` (hub) indexable as now, mark every deeper `/quizzes/...` attempt page noindex (add an explicit rule, not the plain prefix, which would also hide the hub). Remove `/quiz` and `/exam` from the list once the old routes are only redirects.

### Phase 1d: certificates, cheat sheets, shared lists, guard (high)

1. `git mv src/app/certificate/page.tsx src/app/certificates/page.tsx` and `src/app/certificate/[courseId]` to `src/app/certificates/[course]`. Leave `src/app/certificate/verify/` exactly where it is. Legacy handlers: `src/app/certificate/route.ts` and `src/app/certificate/[courseId]/route.ts` (static `verify` still wins over the dynamic segment; add a test).
2. `git mv src/app/cheatsheet/[id]` to `src/app/cheatsheets/[course]/[module]`; legacy `src/app/cheatsheet/[id]/route.ts`.
2b. Guide (D13): `git mv src/app/docs src/app/guide` and `src/components/docs-client.tsx` to `src/components/guide-client.tsx`. Title "Guide: how to use PyLabs", nav and footer label "Guide" (`DOCS_NAV` becomes `GUIDE_NAV` with `href: "/guide"`, `match: ["/guide"]`, `testId: "link-guide"`), `src/lib/flow.ts`, sitemap. One static entry in `next.config.ts`: `/docs` to `/guide`, permanent (a single fixed path costs nothing per request). Update `tests/auth-navigation.test.ts`, `tests/docs-page.test.tsx` (rename to `guide-page.test.tsx`), `tests/seo.test.ts`, `tests/site-pages.test.ts`, `tests/verification/routes.ts`, `script/ui-audit.mjs`. While editing the guide text, bring it in line with this plan (new URLs, Labs and Quizzes sections, no notifications, notes in the dock, 25 MB uploads).
3. Shared path lists:
   - `src/components/shell/nav-items.ts`: Courses `match: ["/courses"]`, Labs `href: "/labs"`, `match: ["/labs"]`, Quizzes label and `match: ["/quizzes"]`, Certificates `href: "/certificates"`, `match: ["/certificates", "/certificate"]`.
   - `src/lib/flow.ts` (`BROWSE_PREFIX`, next-step map), `src/lib/learning-refresh.ts` path list, `src/lib/seo.ts`, `src/app/sitemap.ts` (new URLs only), `src/middleware.ts` `embedOrigins` (still `/cheatsheets`), `src/app/robots.ts`.
4. Guard test `tests/legacy-paths.test.ts`: scans `src/` for the old literal prefixes (`"/module/`, `` `/module/ ``, `/lesson/`, `/quiz/`, `/exam/`, `/lab/`, `/course/`, `/cheatsheet/`, `"/certificate/` other than `verify`) outside the legacy route handlers and fails on any hit. Add it to the normal `pnpm test` run.
5. Tests and scripts that name old paths: `tests/verification/routes.ts`, `script/ui-audit.mjs`, `script/e2e-server.mjs`, the e2e specs, page-smoke. Update them to the new URLs (do not run the browser suites; CI runs them).
6. Docs: route tables in `docs/ARCHITECTURE.md`, `docs/SYSTEM_DESIGN.md`, `README.md`, `docs/DEVELOPER_GUIDE.md`; add an AGENTS.md line: "Pages use section-first URLs from `src/lib/course-url.ts`; old URLs are 308 route handlers in their old folders; `/certificate/verify/{id}` never moves."

Phase 1 risks: missed client-side links (the guard test catches literals, not computed strings); search engines re-index (308 handles it); a cached old page in a browser (harmless, it links to old URLs that redirect).

Rollback: revert the PR. Old URLs return because the moves are reverted with it.

---

## Phase 2: Session cookie, 30-day sliding window (Opus 5.5, high)

Goal: cookie and DB session both last 30 days from the last visit, renewed without a sign-in; admin limits unchanged.

1. Context7 / installed Next docs: setting cookies from middleware (`NextResponse.next()` then `response.cookies.set`), cookie options and the `__Host-` prefix rules.
2. New `src/lib/session-cookie.ts` with no imports (usable in middleware): `SESSION_COOKIE` name (moved from `src/lib/session.ts`, re-exported there), `SESSION_DAYS = 30`, `SESSION_MAX_AGE_SECONDS`, `SESSION_RENEWED_COOKIE = "pylabs_session_renewed"`, `SESSION_RENEW_SECONDS = 86_400`.
3. `src/lib/session.ts`: `startSession` uses `SESSION_DAYS` (30). `endSession` also deletes the renewed marker.
4. `src/db/queries/sessions.ts`:
   - `createSession` default `ttlDays = 30`.
   - `SESSION_IDLE_DAYS` becomes 30 (the sliding expiry is now the idle limit; keep the check so a session with a bad `expires_at` still dies).
   - In `getSessionUser`, the existing throttled session touch (every 5 minutes) also slides expiry for learners: `UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE token = ? AND last_seen_at < ?` with `expires_at = stamp + 30 days`. Admin sessions only update `last_seen_at` (their 8 h absolute limit stays). No extra D1 write: it is the same statement that runs today.
5. `src/middleware.ts`: when the request carries the session cookie and not the renewed marker, set the session cookie again with the same value and `maxAge` 30 days (HttpOnly, Secure in production, SameSite=Lax, Path=/), and set the marker (HttpOnly, 1 day). At most one renewal per browser per day, no DB access in middleware. The matcher already skips `_next/static` and `/api/curriculum`, so public cached responses never get a cookie. A dead token renewed for a day is harmless: `currentUser` still returns null.
6. Migration `migrations/0036_session_thirty_days.sql`: `UPDATE sessions SET expires_at = MIN(expires_at, CAST(strftime('%s','now') AS INTEGER) * 1000 + 30 * 86400000);` so the 10-year sessions shrink to 30 days from deploy (nobody is signed out at deploy). Add the matching note in `migrations/rollback/` and `docs/DATABASE_AND_MIGRATIONS.md`.
7. Copy: the privacy page cookie section says the sign-in cookie lasts 30 days and renews while you use the site; active sessions list (`src/components/active-sessions-card.tsx`) can show the real expiry.
8. Tests (targeted): extend the sessions query tests (`tests/d1-sessions.test.ts`, `tests/auth-security.test.ts`, `tests/recent-auth.test.ts` as they apply): a touch slides learner expiry, admin expiry does not slide, an expired session is refused, a 10-year row is clamped by the migration; a middleware unit test: cookie re-set once, not when the marker is present, never without a session cookie.
9. AGENTS.md: replace any wording that implies long-lived sessions with "30-day sliding sessions; cookie renewed by middleware at most daily".

Risk: a learner away 30 days signs in once (D6). Rollback: revert the PR; the migration only shortened expiries, nothing to undo (sessions re-extend on use either way).

---

## Phase 3: Phone recovery pause (Sonnet 5.5, medium)

1. New `src/lib/recovery-channels.ts` (pure, client-safe): `export const PHONE_RECOVERY_ENABLED = false;` with a comment: owner 2026-12-07, SMS recovery paused; set to `true` to restore, stored numbers are kept.
2. Server actions in `src/app/actions/auth.ts`, before any rate limit or SMS work: `startPhoneVerification`, `confirmPhoneVerification`, `sendRecoveryPhoneCode` and the phone path of `confirmRecovery` return `{ ok: false, message: "Phone recovery is paused. Use your security questions or ask for admin help." }`. `startRecovery` returns `phone: null` when paused (so the forgot form neither offers nor counts it). `removeMyPhone` keeps working.
3. UI: hide the SMS recovery card on `src/app/account/page.tsx` (lines 267-284) and drop phone from the recovery copy at lines 129 and 232; `src/app/dashboard/page.tsx:57` ignores phone when paused; `src/components/forgot-form.tsx` needs no change once `phone` is null, but check its method count text.
4. Copy: `src/lib/faq.ts:45`, `src/app/terms/page.tsx:80`, `src/app/privacy/page.tsx:93,219` say phone recovery is paused.
5. Keep `src/lib/sms.ts`, `src/components/phone-form.tsx`, the DB columns and the phone tests. Phone-flow tests mock the flag on (`vi.mock("@/lib/recovery-channels", () => ({ PHONE_RECOVERY_ENABLED: true }))`); add one test that the paused actions refuse and `startRecovery` hides phone.
6. Admin recovery (`/admin/recovery`) is unaffected.

Rollback: set the constant to `true` (or revert).

---

## Phase 4: Leaderboard every 4 hours (Haiku 5.5, low)

1. `src/db/queries/analytics.ts:227`: `LEADERBOARD_REFRESH_MS = 4 * 3_600_000`; fix the "2-hour" comments at :232 and :349.
2. `src/app/leaderboard/page.tsx:92,133`: build the text from the constant (`every ${LEADERBOARD_REFRESH_MS / 3_600_000} hours`) instead of a literal.
3. Grep `src/lib/faq.ts` and `docs/` for the 2-hour wording and update it.
4. Update `tests/db/queries/analytics.test.ts` and `tests/xp-seasons.test.ts` bucket expectations.
5. Unchanged: names and eligibility are still re-read live for displayed rows (privacy boundary). Windows are UTC 00, 04, 08, 12, 16, 20.

Rollback: revert.

---

## Phase 5: Up to 10 files, 25 MB in total per batch (Sonnet 5.5, high)

1. `src/lib/storage.ts`: `MAX_FILE_BYTES = 25 * 1024 * 1024` (one file can fill the whole batch); new `MAX_FILES_PER_BATCH = 10` and `MAX_BATCH_BYTES = 25 * 1024 * 1024` in a client-safe module (the uploader already reads the extension list from somewhere client-safe; put them beside it).
   - Where each limit is enforced: the batch count and batch total are checked in the uploader before anything is sent (each file is its own request, so the server never sees a batch). The server enforces the per-file 25 MiB, the 56-extension allowlist, the executable-prefix rejection, the 100 MiB per-learner storage, the 30 uploads per hour and the global caps, as today. Someone scripting the route can still send back-to-back batches; the hourly and storage limits bound that. Say this in `docs/IMPLEMENTATION_STORAGE.md`.
2. Audit every `MAX_FILE_BYTES` user: `src/lib/storage-accounting.ts:44` (message from the constant, not "10MB"), the upload route's `Content-Length` check, `readTextBounded` default (if it reads whole text into memory for open-in-Playground, give it its own `MAX_TEXT_READ_BYTES = 10 MiB` so isolate memory stays bounded), `src/app/actions/playground.ts:29` (Server Actions stay under the 1 MiB parser cap regardless; fix the message).
3. Upload route `src/app/api/files/upload/route.ts`: still one file per request, raw streamed body, admission and quota reservation before the body is read. Only the limit changes. Check the Cloudflare Workers request-body limit for the account plan in Cloudflare docs (25 MiB is under the documented 100 MB) and record it in the PR.
4. Uploader `src/components/file-uploader.tsx`:
   - `<input type="file" multiple>`, drag and drop of several files.
   - Client checks per file (allowed extension, not empty) and per selection: more than 10 files, or more than 25 MB together, refuses the whole selection before any upload starts, with a message naming the limit and the selected total (for example "These 6 files add up to 31.2 MB. Upload at most 25 MB at a time.").
   - The picker's `accept` attribute stays the allowlist; the drop zone runs the same checks.
   - Upload one after another (concurrency 1), a row per file: waiting, uploading, done, refused with the server's message.
   - Stop the rest on quota (409/413) or rate-limit (429) answers and say how many were not sent.
   - One bounded `aria-live` status: one announcement per finished file and a final summary, no progress ticks.
   - Refresh the file list once after the batch, not per file.
5. Copy and docs that say 10 MiB (new wording: "up to 10 files and 25 MB at a time; 100 MB of storage per learner"): `src/app/terms/page.tsx:107-108`, `src/components/docs-client.tsx:401`, `src/components/signup-benefits.tsx:31`, `docs/API_CONTRACTS.md:62,114`, `docs/API_REFERENCE.md:181`, `docs/DEPLOYMENT_CHECKLIST.md:133`, `docs/DEVELOPER_GUIDE.md:39,170`, `docs/IMPLEMENTATION_STORAGE.md:51`, `docs/SECURITY_AUDIT_SUMMARY.md:82,227`, `docs/SYSTEM_DESIGN.md:31,346`, `docs/UPLOAD_FORMATS_UPDATE.md:36`, `docs/COMPLETE_UPDATED_FILES.md:215`, and the AGENTS.md storage line ("Per-file 25 MiB (owner decision 2026-12-07)").
6. Tests: storage limit tests, `tests/upload-stream.security.test.ts` size cases, an uploader unit test for the queue (11 files refused, 26 MB total refused, 10 files at 25 MB accepted, stop on 413).

Risk: a 25 MiB stream on a slow phone takes long; the existing truncated-body handling must still release the reservation. Rollback: revert (files already stored above 10 MiB stay valid; the cap only governs new uploads).

---

## Phase 6: Remove notifications, add one-time messages (Opus 5.5, high)

### Remove (code and tests)

1. Pages: `src/app/notifications/` (page, loading), `src/app/admin/notifications/page.tsx`.
2. Components: `notification-bell.tsx`, `notification-bell-trigger.tsx`, `notification-panel.tsx`, `notifications-page-client.tsx`, `admin-notification-form.tsx`, `admin-notification-delete.tsx`.
3. Actions: `src/app/actions/notifications.ts` (the feedback reply moves, step 9).
4. Queries: `src/db/queries/notifications.ts`, its lines in `src/db/queries/index.ts`, `tests/db/queries/legacy-export-contract.json`, `tests/db/queries/architecture.test.ts`.
5. Header: `src/components/shell/site-header.tsx` stops loading the feed and rendering the bell (keep the XP fetch it shares a `Promise.all` with). This removes D1 reads from every signed-in page.
6. Other references: admin sidebar link, `src/lib/seo.ts:35`, `src/lib/feedback-validation.ts:25` page key, `src/lib/notification-validation.ts` (replace with message validation), the `notifications` budget in `src/lib/rate-limit.ts` (rename to `messages`, same edge bindings), `src/components/docs-client.tsx`, `src/app/terms/page.tsx`, Drizzle definitions in `src/db/schema.ts` and `src/db/learning-schema.ts` for tables no code reads.
7. Scripts: `script/prepare-notification-migration.sql` (delete), `script/benchmark-d1-reads.mjs`, `script/fixtures/d1-read-queries.json`, `script/import-sqlite.ts`, `script/migrations.ts`, `script/ui-audit.mjs`, `script/verify-readiness.mjs`.
8. Tests: delete `tests/db/queries/notifications.test.ts`, `tests/notification-read-cost.test.ts` (also remove it from the `test:integration` list in `package.json`), `tests/notifications-page.test.tsx`, `tests/notifications.test.ts`; edit `tests/database-import.integration.test.ts`, `tests/database-scaling.test.ts`, `tests/integration/account-erasure.test.ts`, `tests/page-smoke.test.tsx`, `tests/rate-budgets.test.ts`, `tests/recent-auth.test.ts`, `tests/security/privacy.test.ts`, `tests/ui-rules.test.ts`, `tests/verification/routes.ts`, `tests/e2e/accessibility-security.spec.ts`. Add a legacy redirect `/notifications` to `/dashboard` (temporary) in `next.config.ts` so old links do not 404.

### Add (one-time messages)

Migration `migrations/0037_learner_messages.sql`:

```sql
CREATE TABLE IF NOT EXISTS user_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  feedback_id INTEGER REFERENCES feedback(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  shown_at INTEGER
);
CREATE INDEX IF NOT EXISTS user_messages_pending ON user_messages(user_id, id) WHERE shown_at IS NULL;
ALTER TABLE users ADD COLUMN pending_messages INTEGER NOT NULL DEFAULT 0;
-- Owner decision 2026-12-07 (D11): notifications and every pre-ledger XP
-- table go. Children before parents. Lifetime XP lives in xp_ledger and
-- user_learning_stats; xp_award_baseline keeps the frozen pre-switch credit.
DROP TABLE IF EXISTS notification_dismissals;
DROP TABLE IF EXISTS notification_reads;
DROP TABLE IF EXISTS user_notification_xp;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS user_xp_events;
DROP TABLE IF EXISTS user_one_time_rewards;
DROP TABLE IF EXISTS user_worked_example_records;
DROP TABLE IF EXISTS user_name_penalties;
```

Before writing the drops, the agent re-checks: no trigger, view or foreign key in `migrations/` still references these tables (search every migration for each name, including `CREATE VIEW` and `REFERENCES`), and no code in `src/`, `script/` or `tests/` reads them apart from what this phase deletes. If one does, stop and report it rather than drop. Indexes on the dropped tables go with them.

Before applying to staging and production: record a D1 Time Travel bookmark (`wrangler d1 time-travel info`) in the PR, and run `SELECT COUNT(*) FROM user_learning_stats s WHERE s.xp <> (SELECT COALESCE(SUM(l.amount), 0) FROM xp_ledger l WHERE l.user_id = s.user_id)` and expect 0 (if it is not 0, stop: the ledger trigger guard should make it impossible, so investigate before dropping anything), proving XP does not depend on the dropped tables. Add a rollback note in `migrations/rollback/` and `docs/DATABASE_AND_MIGRATIONS.md`: the drops are permanent; recovery is a Time Travel restore into new resources, per the existing incident rules.

Also remove from code: the Drizzle definitions of every dropped table (`src/db/schema.ts`, `src/db/learning-schema.ts`), their mentions in `script/import-sqlite.ts`, `script/migrations.ts`, `script/verify-readiness.mjs`, backup or export scripts, and tests (`tests/database-import.integration.test.ts`, `tests/database-scaling.test.ts`, `tests/integration/account-erasure.test.ts`, `tests/db/queries/legacy-export-contract.json`). AGENTS.md: delete the line "The pre-ledger XP tables ... receive no writes. Drop them only in a later migration ..." and add "Pre-ledger XP tables and notifications were dropped by 0037 (owner, 2026-12-07)". Update the pre-ledger table list near the top of `docs/XP_SEASONS_PLAN.md` and `docs/DATABASE_AND_MIGRATIONS.md` the same way.

9. Queries in a new domain file `src/db/queries/messages.ts` (primary only):
   - `sendMessage({ userId, body, feedbackId })`: one `rawBatch`: insert the message, `UPDATE users SET pending_messages = pending_messages + 1 WHERE id = ? AND active = 1`.
   - `claimMessages(userId)`: one `rawBatch`: `UPDATE user_messages SET shown_at = ? WHERE user_id = ? AND shown_at IS NULL AND id IN (SELECT id FROM user_messages WHERE user_id = ? AND shown_at IS NULL ORDER BY id LIMIT 5) RETURNING id, body, created_at`, then `UPDATE users SET pending_messages = (SELECT COUNT(*) FROM user_messages WHERE user_id = ? AND shown_at IS NULL) WHERE id = ?`. Read the claimed rows from RETURNING, never from change counts.
   - Erasure: rows cascade with the user; the account-erasure test asserts it.
10. `pending_messages` reaches the page for free: `getSessionUser` already reads the whole `users` row, so add the column to `src/db/schema.ts`, `toAuthUser` and the `AuthUser` type. No extra D1 read on any page.
11. Admin side: the feedback reply modal (`src/components/admin-feedback-solution-modal.tsx`) calls a new `adminReplyToFeedback(formData)` in `src/app/actions/admin.ts`: `requireAdmin`, the same recent-auth rule the old reply used, the `admin` rate limit, feedback must exist and still have a `user_id`, body 1 to 2000 plain-text characters; keep the old "mark resolved" behaviour. Show on the admin feedback list whether the reply was seen (`shown_at`). Optional: a "Send message" button on `src/app/admin/users/[id]` using `sendMessage` without `feedbackId` (D10).
12. Learner side:
    - Server action `claimMyMessages()` in a new `src/app/actions/messages.ts`: `requireUser`, `messages` rate limit, returns the claimed messages.
    - `src/app/layout.tsx` renders `<MessageLoader pending={Boolean(user?.pendingMessages)} />` (reads the cached `currentUser()`). The loader is a tiny client component that does nothing when `pending` is false; otherwise it imports `learner-message-modal.tsx` on demand (the `ForcePasswordChangeModal` pattern), calls `claimMyMessages()` once and shows the modal.
    - Modal: `role="dialog"`, `aria-modal="true"`, labelled "Message from PyLabs", focus moves to Close, Escape closes, focus returns to where it was; several messages show stacked, newest first; closes after 10 seconds, paused on hover and focus; a thin countdown bar that does not move under reduced motion; design tokens only.
    - No polling, no page, no bell, no header badge.
13. Tests (targeted): `tests/db/queries/messages.test.ts` against migrated SQLite (send increments, claim returns at most 5, claim twice returns nothing, counter returns to 0, erasure cascade); an action test for the admin reply (non-admin refused, deleted feedback user refused); a modal component test (auto-close timer, pause, Escape).
14. AGENTS.md: replace "Version notifications use conflict-safe insertion..." with the one-time message rules (shown once, claimed atomically on display, no polling, cascade on erasure). Update `docs/ARCHITECTURE.md` domain table (`notifications` out, `messages` in) and `CLAUDE.md` domain list.

This also removes the "The notification could not be updated" error the owner saw when replying to feedback.

Rollback: revert the PR. The migration's table drops cannot be undone by a revert; the dropped notifications and pre-ledger XP rows come back only through a Time Travel restore from the bookmark recorded in the PR.

---

## Phase 7: Notes dock and modal (Sonnet 5.5, high)

1. Lesson page (`src/app/courses/[course]/[module]/[lesson]/page.tsx` after Phase 1): remove `NoteEditor` and the `getNote` read. The page then reads only progress. Delete `src/components/note-editor.tsx` once unused.
2. Note context, pure, new `src/lib/note-context.ts`: `NoteKey` is a lesson id (existing rows keep working), `module:<id>`, `course:<id>` or `general`. `describeNoteKey(key)` returns label, kind and href; unknown keys (removed lessons) read as "Older note". Validation helper for the server.
3. Pages declare their context, so the dock does not parse URLs: a small client component `<NoteScope noteKey="..." label="..." />` writes to a module-level store (`useSyncExternalStore`) and clears it on unmount. Render it in lesson, lesson quiz, lesson Lab (lesson key), module, module Lab, module exam (module key), course, final, placement (course key). Everywhere else the store is empty and the modal uses `general`.
4. Dock: `NotesTrigger` in `src/components/dock-triggers.tsx` (lucide `NotebookPen`, label "Notes"); `src/components/notes-button.tsx` wraps it in `OnIntent` loading `notes-panel.tsx`, exactly like `feedback-button.tsx`. Mount it in the `tool-dock` in `src/app/layout.tsx`, only for signed-in users.
5. `notes-panel.tsx`: opens as a dialog; header "Note for: <label>" with a two-way switch between the page's context and General; loads the note only when opened (server action `getMyNote(key)`, primary, one row); textarea; Save button and Ctrl/Cmd+Enter; empty body deletes (existing `saveNote` semantics); Escape closes and keeps the draft in memory for that key; status in a bounded `aria-live`.
6. Server: `src/app/actions/learn.ts` `updateNote` accepts a `NoteKey`, validates it with step 2 (lesson must exist; module and course ids must exist; or `general`), keeps the body limit and the `learning` rate limit, and revalidates only `/notes`. `src/db/queries/learning.ts` `getNote`/`saveNote`/`listNotes` keep the `lesson_id` column (it now holds the key); document that in the file. No migration.
7. Notes page (`src/app/notes/page.tsx`, `src/components/notes-list.tsx`): each row shows the context label, a link to the context page when there is one, Edit (opens the same panel with that key and the body already on the page, no fetch) and Delete (confirm). After a save the row updates in place.
8. Tests: `note-context` unit tests; `updateNote` key validation; notes-list edit flow; remove or update tests that render `NoteEditor` on the lesson page.
9. Docs: `docs/DESIGN_SYSTEM.md` dock section gains the Notes button; AGENTS.md line "Notes are written in the dock modal, not on lesson pages; keys are lesson id, module:, course: or general".

Done when: no lesson page reads a note on render; the dock Notes button opens the right context on every page; `/notes` edits in the modal.

Rollback: revert the PR (stored notes are untouched; lesson-keyed notes are the same rows).

---

## Phase 8: Server-call cuts (8a Sonnet 5.5 high; 8b Opus 5.5 high)

Today, from reading the code (not measured), one signed-in lesson view costs about 10 to 11 D1 reads and 3 to 4 writes: the session lookup, the account font read, the header's notification feed and XP total, the full progress snapshot (lessons, exercises, quiz bests, XP, streak), the note, then a `viewLesson` Server Action with its own session lookup, an exact D1 rate-limit count and a progress write. D1 bills rows read and written, so cutting rows matters as much as cutting queries.

Shared rules for both parts:

- Before starting, update `tests/read-budget.test.ts` (and any per-page read budget it holds) to the new, lower budgets as each cut lands, so a regression fails CI.
- Optional evidence, only if the owner allows the run: `pnpm benchmark:d1:reads` before and after, recorded in `docs/TESTING_EVIDENCE.md` and `docs/PERFORMANCE_IMPROVEMENTS.md`. Otherwise write "not measured".
- Authorization, quotas, XP awards and leaderboard eligibility stay on primary. No cut may cache anything across learners or past an exclusion, rename or erasure.

Already covered elsewhere: S1 (header notification feed) is removed by Phase 6; S2 (lesson note read) by Phase 7.

Status 2026-12-08, branch `feat/server-call-cuts`: S5, S7, S12 and S13 done (owner's pick), measured in TESTING_EVIDENCE.md (Phase 8 cuts). S13 was then reworked at the owner's request (same day): every board is stored as one row holding its top 100 (migration 0040, `board_snapshot`), rebuilt hourly and edited by triggers on a hide, rename or erasure; pages show the top 20 and tell a viewer their rank to #100, and nothing counts every learner ahead. The per-isolate rank cache and `board_generation` it replaced never shipped. S3, S4, S6, S8, S9, S10 and S11 are not started.

### Phase 8a: jobs and client batching (Sonnet 5.5, high; can run any time)

**S7, drop the unused leaderboard cache.** `leaderboard_cache` is rebuilt once a day by the daily maintenance run (`rebuildLeaderboardCache` in `src/jobs/update-summaries.ts:72-73`, step `leaderboard_rebuild` in `src/app/api/internal/maintenance/route.ts:28`) and read only by the health check (`src/app/api/health/route.ts`) and `getLeaderboardSnapshot` in `src/db/summary-queries.ts:17`, which has no caller.
1. Delete the rebuild function, the maintenance step, `getLeaderboardSnapshot` and the health-check line.
2. Migration `migrations/0038_drop_leaderboard_cache.sql`: `DROP TABLE IF EXISTS leaderboard_cache;` (first re-check that no trigger, view or other migration-defined object references it), rollback note, `docs/DATABASE_AND_MIGRATIONS.md`.
3. Remove it from `script/` backup, import and readiness lists and from tests.
Saves: one rebuild a day, measured at 8,007 rows read and 3,003 written with 1,000 or more learners (TESTING_EVIDENCE.md, Phase 8 baseline).

**S8, daily statistics once a day.** The hourly run recomputes today's `daily_activity_stats` row and runs the catch-up (`maintenance/route.ts:39-40`).
1. Run `computeDailyStats` for the day that just closed and `catchUpDailyStats` only in the daily run (`0 0 * * *` in `wrangler.jsonc`). The hourly run keeps only the cleanup steps (storage sweep, retention, rate-limit and metric pruning, assessment and session expiry, season close).
2. The admin dashboard (`src/db/queries/admin.ts:61-63`) adds today's figures with one live query over today's rows (from UTC midnight), run only when an admin opens the page.
3. AGENTS.md: replace "Hourly work aggregates today and catches up at most two missing/stale closed UTC days" with "The daily run aggregates the closed day and catches up at most two missing/stale closed UTC days; today's figures are computed live for the admin page".
Saves: 23 recomputations a day.

**S10, text size saved once (D15).** `src/components/font-size-provider.tsx:136-142` calls `saveFontPreferencesAction` on every click.
1. Keep the localStorage and cookie writes immediate. Debounce the Server Action: one save 2 seconds after the last change, and flush on `pagehide` if a save is pending (fire and forget; losing it only loses the account copy).
2. Test: five quick clicks produce one save.
Saves: one Server Action and D1 write per extra click.

**S11, Playground runs batched.** Every Run calls `logPlaygroundRun` (`src/app/actions/learn.ts:297-303`): rate limit, an `activity` insert (whose trigger from migration 0016 bumps `user_learning_stats.playground_runs`), a run-count read and sometimes an achievement check.
1. `src/components/playground-client.tsx` counts finished Runs locally and sends them in one call when the count reaches 10, 5 minutes after the first unsent run, or on `pagehide`. The `pagehide` flush uses `fetch(..., { keepalive: true })` to a new authenticated route `src/app/api/playground/runs/route.ts` (exact app `Origin` check, cookie session, edge rate limit, body `{ count }` bounded 1 to 50); the other flushes call a Server Action `logPlaygroundRuns(count)`.
2. Server: one batch per call. Add `count` to `playground_runs`, and insert one `playground` activity row only if the learner has none today (it feeds the streak and daily stats). Account for the 0016 insert trigger, which adds 1 on that insert, so the counter rises by exactly `count`. A test proves the counter rises by exactly `count` with and without the daily row.
3. Run the playground achievement check only when the new total crosses a target in `PLAYGROUND_TARGETS` (already the rule, keep it).
4. Document the route in `docs/API_CONTRACTS.md` and `docs/API_REFERENCE.md`; add it to the OpenAPI file checked by `pnpm docs:validate`.
Saves: about nine of every ten Run calls.

**S12, achievements checked only when one can be earned.** `syncAchievements` (`src/db/queries/learning.ts:216`) rebuilds every stat (the full progress snapshot, reviews, notes, playground runs) after every lesson completion, quiz, practice save, review, note and playground milestone (callers at `src/actions/quiz-submit.ts:35`, `src/app/actions/learn.ts:123,215,254,275,303`, `src/lib/lesson-completion.ts:51`).
1. Add `syncAchievementFamily(userId, family, value)`: each caller passes the one stat its write changed (taken from the write's RETURNING or the summary row it already read). If `value` is not one of that family's targets (`badgeTargets(family)`), return without any read. Otherwise insert just the newly earned codes with the existing `ON CONFLICT DO NOTHING RETURNING`.
2. Keep the full `syncAchievements` for the achievements page and for any family whose stat is not available cheaply; say which in the code.
3. Tests: a completion that crosses no target does no achievement read; one that crosses a target awards exactly that badge; running it twice is harmless.
Saves: several reads on almost every learning write.

### Phase 8b: pages and sessions (Opus 5.5, high; after Phases 1, 2 and 4)

**S3, XP in the session lookup.** The header reads XP with a separate query (`xpForUser` in `src/components/shell/site-header.tsx:52`).
1. `getSessionUser` (`src/db/queries/sessions.ts:61`) adds `LEFT JOIN user_learning_stats` and selects `xp`; `toAuthUser` and `AuthUser` carry it. The header uses `user.xp`; `xpForUser` stays for other callers.
2. Test: the header's XP equals the ledger total and costs no extra query.
Saves: one read on every signed-in page that does not load the progress snapshot (React `cache` already shares the XP read with the snapshot on the others); measured 2 queries and 4 rows down to 1 query and 3 rows.

**S4, lesson views sent once a day (D16).** `src/components/lesson-client.tsx:66-69` calls `viewLesson` on every lesson open; `viewLesson` (`src/app/actions/learn.ts:72-80`) runs an exact D1 rate-limit count and a progress write.
1. The lesson page passes `viewedToday` (the lesson's `viewedAt` falls on today's UTC date) and `LessonClient` skips the call when it is true.
2. Give lesson views their own rate-limit action on the Workers binding (add it to `EDGE_ACCOUNT_ACTIONS` and `EDGE_IP_ACTIONS` in `src/lib/rate-limit.ts`); completions keep the exact D1 learning budget. Update the AGENTS.md rate-limit line to name this exception.
3. Tests: no call when viewed today; one call otherwise; the streak still counts the day.
Saves: a whole request (session read, rate-limit read and write, progress write) on every repeat view, and the D1 rate-limit work on first views.

**S5, page-sized progress reads.** `progressSnapshot` (`src/db/queries/analytics.ts:92-130`) reads every lesson row, every exercise row, every quiz best, XP and streak, on course, module, lesson, Lab and quiz pages alike.
1. Add page-sized readers in `src/db/queries/analytics.ts`: `moduleProgress(userId, moduleId)` (that module's lessons, quiz bests and exercise ids), `lessonProgressView(userId, lessonId, moduleLessonIds)` (one lesson's state and quiz best, plus how many of the module's lessons are complete), `exerciseProgressFor(userId, exerciseIds)`. Each uses `WHERE user_id = ? AND <key> IN (...)` and stays under D1's 100 bound parameters (chunk if a list could exceed it).
2. Use them on the module, lesson, lesson Lab, module Lab, lesson quiz and module exam pages. The course page, the dashboard and the hubs keep the full snapshot (they show everything).
3. These are display reads: they may use the request-scoped read session (`getReadDb`/`rawReadAll`) under the existing rule that a primary write in the same request forces the next read through primary. Nothing that decides access or credit uses them.
4. Tests in `tests/db/queries/` against migrated SQLite: same answers as the full snapshot for the rows they cover.
Saves: most rows read on module, lesson, Lab and quiz pages.

**S6, streak only where it is shown.** The snapshot computes the streak on every learning page; only the dashboard, XP, account and admin user pages show it.
1. Remove `streak` from `ProgressSnapshot`; those four pages call `streakForUser` themselves; `achievementStats` (`src/db/queries/learning.ts`) calls it too.
Saves: one read on every other learning page.

**S9, fewer activity writes (D17).** `getSessionUser` writes the session and the account `last_seen_at` every 5 minutes for every active learner (`src/db/queries/sessions.ts:83-91`).
1. Learner sessions: throttle 15 minutes (the same write also slides the 30-day expiry from Phase 2). Admin sessions: keep 5 minutes.
2. `users.last_seen_at`: write only when its stored value is not today (UTC). Admin learner table and user page (`src/components/admin-learners-table.tsx`, `src/app/admin/users/[id]/page.tsx`) show it as a date.
3. AGENTS.md: replace "touchUser conditionally throttles at 300,000ms" with the new numbers.
4. Tests: learner touch at 14 minutes writes nothing, at 16 minutes writes once; admin at 6 minutes writes; account stamp written once per day.
Saves: about 80% of activity writes.

**S13, leaderboard rank without a counting query each visit.** `rankForUser` and `seasonRankForUser` (`src/app/leaderboard/page.tsx:86,127`, `src/app/xp/page.tsx:65-67`, `src/app/dashboard/page.tsx:51`) count every learner ahead of the viewer on each visit when the viewer is outside the top 20.
1. Keep each viewer's own rank in a bounded per-isolate map (at most 1,000 entries, oldest dropped) keyed by user, board and the 4-hour bucket from Phase 4.
2. Eligibility is still read live on every visit: one indexed lookup of the viewer's `eligible` flag and active state on primary; if not eligible, show no rank and drop the cached value. This keeps the AGENTS.md rule that no rank outlives an exclusion, rename or erasure.
3. Tests: a second visit in the same bucket runs no counting query; an excluded viewer sees no rank at once.
Saves: the counting scan (rows scanned grow with the number of learners ahead) on repeat visits.

As built (owner, 2026-12-08), replacing steps 1 to 3: each board is one stored row holding its top 100 (migration 0040), rebuilt by the first visit of each hour; a visit reads it and the viewer's own row. The board shows 20, the viewer gets a rank to #100 and below that the XP to reach it. Triggers remove hidden and erased learners from every stored board and apply renames in the same write.

Rollback for Phase 8: revert each part's PR. Migration 0038 only dropped an unused cache table; nothing reads it after the revert either, so no restore is needed.

---

## Phase 9: Final docs pass and review (Sonnet 5.5, medium)

1. `docs/INDEX.md` links this plan; `README.md` command table unchanged.
2. Run `/code-review high` on the merged result, or on each PR before merge.
3. List for the owner the gates CI ran and the ones that stay operator gates (browser behaviour of the modal and dock, real SMS off in production, 25 MB upload on hosted Workers, redirects on the deployed Worker).

---

## 5. Other rearrangements recommended (for the owner)

- One section per kind of page: Courses for reading, Labs for practice, Quizzes for every assessment (lesson quizzes, module exams, finals, placements). Course and module pages only link into the other sections.
- Breadcrumbs follow the URL section, so a quiz page never sends the learner to the reading page by accident.
- Nav labels match the URLs ("Labs", "Quizzes", "Certificates").
- Course and module pages lose the inline Lab lists, which also makes them lighter to render.
- Removing the notification feed and the lesson-page note read cuts D1 reads on every signed-in page.
- Review and Flashcards stay top level because they span all courses.

## 6. Invariants that must still hold

- Stored ids never change: course ids keep `-v1`; quiz, exam and final target ids; XP ledger keys; certificate `course_id`; note keys for lessons.
- Lifetime XP, `xp_ledger`, `xp_award_baseline`, season tables and archives are never touched by the table drops in 0037.
- `/certificate/verify/{id}` stays where it is.
- Only fingerprinted static assets and projected curriculum are publicly cached; middleware cookie renewal never touches them.
- Authentication, quotas, message claims and XP stay on primary.
- No client component imports `@/content`, `src/lib/routes.ts` or any curriculum index.
- Upload admission and quota reservation still happen before the body is read; one file per request.
- Admin sessions keep their 8 h absolute and 30 min idle limits.

## 7. Checklist

- [x] Phase 0 setup
- [x] Phase 1a route foundations, courses, modules, lessons
- [x] Phase 1b Labs section, module page without labs
- [x] Phase 1c Quizzes section
- [x] Phase 1d certificates, cheat sheets, Guide (`/docs` to `/guide`), shared lists, guard test, docs
- [x] Phase 2 session 30-day sliding cookie
- [x] Phase 3 phone recovery paused
- [x] Phase 4 leaderboard every 4 hours
- [x] Phase 5 up to 10 files, 25 MB in total per batch
- [x] Phase 6 notifications and pre-ledger XP tables removed, one-time messages added
- [x] Phase 7 notes dock and modal
- [ ] Phase 8a server-call cuts S7, S8, S10, S11, S12
- [ ] Phase 8b server-call cuts S3, S4, S5, S6, S9, S13
- [ ] Phase 9 docs pass and review
