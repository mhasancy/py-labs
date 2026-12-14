# Feature Showcase and Competitive Gaps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Tick a box in this file when its step is done, in the same commit (AGENTS.md, "Agent task list").

**Goal:** Make PyLabs' classes, code sharing and other strong features easy to find, then close the gaps against competitors that matter most to teachers and learners.

**Architecture:** Phase 1 changes only pages, copy and one grouped query, with no migration. Phase 2 deepens classes inside the existing `classes` domain (`src/db/queries/classes.ts`, `src/app/actions/classes.ts`, `src/app/classes/**`) and adds migration `0047`. Later phases add optional sharing, practice and content work, each behind an owner answer from the report's section 9.

**Tech Stack:** Next (installed version, read `node_modules/next/dist/docs/` before framework changes), OpenNext on Cloudflare Workers Free, D1 through `src/db/client.ts`, Vitest (`pnpm test <path>`), Tailwind with the tokens in `src/app/globals.css` and roles in `src/app/system.css`.

**Spec:** [docs/COMPETITOR_REVIEW_2026-12.md](../../COMPETITOR_REVIEW_2026-12.md). Section numbers below (for example "report 8.1") point into it.

## Global Constraints

- Never commit to `main`. One branch per phase, named `claude/<phase-slug>`, merged through a PR with green CI. Do not use `--no-verify`.
- Every task that changes behaviour updates `src/lib/guide/entries.ts` in the same commit; server numbers reach the guide only through `src/lib/guide/limits.ts` (`GuideLimits`).
- Every session that changes files appends one entry to `docs/AGENT_LOG.md` (template at its top). Executed results go only to `docs/TESTING_EVIDENCE.md`.
- No em dash (U+2014) in code, copy, comments or docs. No lucide `Sparkles` or similar icons.
- UI: read `docs/DESIGN_SYSTEM.md` sections "Rules for agents", "Speed" and "Definition of done" before any UI step. Colours only from token families; text and space only from `src/app/system.css` roles; pages start with `PageHero` inside `page-stack`; links use `@/components/link`. `tests/theme-tokens.test.ts` and `tests/ui-rules.test.ts` must pass.
- Home, the header, the footer and the parts they share (including `src/components/signup-benefits.tsx`) change only after owner answer Q1.
- Migrations are new files starting at `migrations/0047_*.sql`. Never edit an applied migration. Update `docs/DATABASE_AND_MIGRATIONS.md` with each new one.
- Queries live in the owning domain file (`src/db/queries/classes.ts` for classes, `src/db/queries/files.ts` for public links); they are async, awaited, bounded and use `rawGet`, `rawAll`, `rawRun` or the batch helpers from `src/db/client.ts`. Authorization reads (membership, teacher, owner) use the primary helpers, never `getReadDb` or `rawRead*`.
- Server Actions check the session with `currentUser()` and call `enforceRateLimit("classes", String(user.id))` (or the bucket the action area already uses) before any write.
- No progression locks and no XP from anything in this plan. Assignments, daily challenges, boards and galleries never grant XP or block content (AGENTS.md, "Authentication and assessment trust" and "XP ledger").
- Cost: Workers Free allows 10 ms CPU per request. New public pages are static (no database read). New reads run only on the page that needs them, use an existing index and return at most a few hundred rows. No polling, no timers.
- Client components never import `src/lib/routes.ts` or the curriculum; the server page passes hrefs and option lists as props (AGENTS.md, "URLs").
- Library APIs: query Context7 for the pinned version before writing code that calls a library API you have not already seen in this repo (AGENTS.md, "Library documentation"). Pure SQL, copy and tests need no lookup.
- Owner preference: do not run the full e2e, visual, a11y or whole-suite runs locally. Run `pnpm typecheck`, `pnpm lint --max-warnings=0` and the scoped `pnpm test <file>` commands each task names; CI runs the rest. List any gate you did not run in the PR body.

## Review Focus

1. **A learner leaves or is removed from a class.** Every teacher view, assignment list, export and board must drop them on the next request, because membership is read on primary each time. Tests in T5, T8 and T10 remove a member and assert they are gone.
2. **A curriculum id disappears or is renamed** (lesson, module or course in an assignment, or a Lab task id). Pages must render "This item is no longer in the course" instead of throwing. Tests in T8.
3. **Due dates around midnight and time zones.** Store a calendar date (`YYYY-MM-DD`), compare it with the UTC date, show it as a date only. Tests in T8.
4. **CSV export with hostile names.** Commas, quotes, new lines, and cells starting with `=`, `+`, `-`, `@`, tab or carriage return must be quoted and neutralised. Tests in T6.
5. **Guessed ids.** A guest, a non-member or another teacher opening `/classes/<id>`, the export URL, a removed assignment or a revoked public link gets nothing (redirect, 404 or "no longer shared"), never data. Tests in T5, T6, T8 and T11.

---

## Phase 0: Owner answers

- [x] **Step 1:** Ask the owner questions Q1 to Q9 from report section 9 (copy the table into the PR or the chat as written). Record each answer with its date in this file under "Owner answers" below.
- [x] **Step 2:** Start Phase 1 tasks that need no answer (T1 without its Trinket section, T2, T4, T5, T6, T7, T18, and later T13, T14, T16) while waiting.

### Owner answers

| Q | Answer | Date |
|---|---|---|
| Q1 | Yes: two sign-up benefit items and a footer link, text only, no restyle | 2026-12-14 |
| Q2 | Yes: a short factual "Moving from Trinket" section on /teachers | 2026-12-14 |
| Q3 | Yes: AI hints in production, after the owner reviews 20 staging hints (T17 step 1) | 2026-12-14 |
| Q4 | Yes: an embed other websites may frame; read-only, because the runner cannot be framed by outside sites | 2026-12-14 |
| Q5 | Yes: an opt-in gallery that only the administrator approves, titles only, no names | 2026-12-14 |
| Q6 | Yes: optional class board, off by default | 2026-12-14 |
| Q7 | Yes: an exam skills module; content plan in `docs/superpowers/plans/2026-12-14-exam-skills-module-content-plan.md` waits for the owner's yes | 2026-12-14 |
| Q8 | Yes: one private teacher comment per shared file, seen only by that teacher and learner | 2026-12-14 |
| Q9 | pending | - |

---

## Phase 1: Show what exists (branch `claude/showcase-classes-sharing`)

### Task T1: Public `/teachers` page

**Files:**
- Create: `src/app/teachers/page.tsx`
- Modify: `src/lib/guide/entries.ts` (add `"/teachers"` to the `routes` of entry `teach-class`, and a link `{ href: "/teachers", label: "Classes for teachers" }`)
- Modify: `src/app/sitemap.ts` (add `/teachers`)
- Modify: `public/llms.txt` (new "## For teachers" section: free classes, join code, no learner email, what the teacher sees, link to `/teachers`)
- Modify: `src/components/shell/nav-items.ts` (Classes `description`: `"Join or run a free class"`)
- Modify: `src/lib/guest-html-cache.ts` (add `"/teachers"` to `GUEST_CACHE_PREFIXES` if the list holds the other static public pages such as `/about`; follow `docs/PUBLIC_PAGE_CACHING.md`)
- Test: `tests/teachers-page.test.tsx` (new), `tests/sitemap.test.ts`, `tests/guide-coverage.test.ts`

**Interfaces:**
- Consumes: `MAX_TEACHER_CLASSES`, `MAX_CLASS_MEMBERS`, `MAX_LEARNER_CLASSES`, `MAX_CLASS_FILE_SHARES`, `MAX_CLASS_NOTE_SHARES` from `src/db/queries/classes.ts`; `STATS` from `@/content`; `PageHero` from `@/components/run-it`; `ButtonLink` from `@/components/ui`.
- Produces: the route `/teachers`, linked by T2, T3 and T7.

**Page content (exact section order; copy may be polished but every point stays):**
1. `PageHero`, h1 `text-page`: "Free Python classes for teachers". Lede: classes are free, learners need only a username and password, Python runs in the browser with nothing to install.
2. h2 "What a class gives you": progress per learner (lessons completed, best quiz scores; add "Lab tasks solved" once T5 is merged), shared files, Playground programs and notes, a join code you can renew. Limits read from the constants above, never typed.
3. h2 "Start in four steps": create a free ID; open Classes and type a class name; give learners the code; open the class to follow progress.
4. h2 "What you never see": a learner's code, files or notes unless they share them with the class.
5. h2 "What your learners get": the 3 courses, `STATS.labTasks` Lab tasks, `STATS.questions` quiz questions, spaced review, flashcards, a free certificate, offline reading, turtle drawing and `input()` in the Playground.
6. h2 "Moving from Trinket" (only after Q2 is "yes"): Trinket closed on 31 August 2026; PyLabs runs Python 3 with turtle and `input()` in the browser; paste a program into the Playground, save it, share it with your class. No logo, no other claims.
7. Two buttons: "Create a free ID" (`/signup`) and "Open Classes" (`/classes`).
- Metadata: title "Free Python classes for teachers", description 100 to 155 characters. The page reads no database and no session.

- [x] **Step 1: Write the failing test** `tests/teachers-page.test.tsx`: render the page; assert the h1 text; assert the text contains `String(MAX_CLASS_MEMBERS)` and `String(MAX_TEACHER_CLASSES)`; assert links with `href="/classes"` and `href="/signup"`; assert the rendered HTML contains no em dash (build it in the test as `String.fromCharCode(0x2014)`); assert `metadata.description.length` is between 100 and 155.
- [x] **Step 2: Run it to see it fail:** `pnpm test tests/teachers-page.test.tsx` (expected FAIL: module not found).
- [x] **Step 3: Create `src/app/teachers/page.tsx`** as a server component with the sections above, and make the other file changes listed.
- [x] **Step 4: Run** `pnpm test tests/teachers-page.test.tsx tests/sitemap.test.ts tests/guide-coverage.test.ts` (expected PASS), then `pnpm typecheck` and `pnpm lint --max-warnings=0`.
- [x] **Step 5: Commit** `git add src/app/teachers src/lib/guide/entries.ts src/app/sitemap.ts public/llms.txt src/components/shell/nav-items.ts src/lib/guest-html-cache.ts tests/teachers-page.test.tsx` then `git commit -m "Add a public page that explains free classes for teachers"`.

### Task T2: Guests see an explainer on `/classes` instead of a redirect

**Files:**
- Modify: `src/app/classes/page.tsx`
- Test: `tests/classes-guest.test.tsx` (new)

**Interfaces:**
- Consumes: `currentUser`, `signInPath` from `@/lib/session`; `/teachers` from T1.
- Produces: nothing new for other tasks.

**Behaviour:** when `currentUser()` is null, render `PageHero` ("Classes") with a two-sentence lede (join your teacher's class with a code, or run your own class for free), a `ButtonLink` "Sign in to join or make a class" to `await signInPath("/classes")`, and a link "How classes work" to `/teachers`. Do not call any class query for a guest. Signed-in behaviour is unchanged. `/classes/[id]` keeps its redirect.

- [x] **Step 1: Write the failing test:** mock `currentUser` to return null; render `ClassesPage()`; assert no redirect was thrown, the sign-in link's `href` starts with `/signin`, a link to `/teachers` exists, and `listLearnerClasses` and `listTeacherClasses` were not called.
- [x] **Step 2: Run** `pnpm test tests/classes-guest.test.tsx` (expected FAIL: redirect thrown).
- [x] **Step 3: Implement** the guest branch in `src/app/classes/page.tsx`. Update guide entry `join-class` steps: "Not signed in? Open Classes and press Sign in to join or make a class."
- [x] **Step 4: Run** `pnpm test tests/classes-guest.test.tsx tests/guide-coverage.test.ts tests/security/class-access.test.ts` (expected PASS).
- [x] **Step 5: Commit** with message "Show guests what classes are instead of redirecting".

### Task T3: Name classes and sharing in the sign-up benefits and footer (needs Q1)

**Files:**
- Modify: `src/components/signup-benefits.tsx` (two new items)
- Modify: `src/components/shell/site-footer.tsx` (one link "For teachers" to `/teachers`, in the existing About column, no restyle)
- Test: the existing test that renders `SignupBenefits` (find it with `grep -rl SignupBenefits tests`), or `tests/signup-benefits.test.tsx` (new)

**Item copy (exact):**
- Title "Classes with your teacher", body "Join your teacher's class with a code, or run your own class for free."
- Title "Share a program with a link", body "Send a read-only link to any program. People can run a copy in their own Playground."

- [x] **Step 1: Write the failing test:** render `SignupBenefits`; assert both titles appear; render the footer; assert a link with `href="/teachers"`.
- [x] **Step 2: Run** the test (expected FAIL).
- [x] **Step 3: Add** the two items and the footer link. Keep the grid even: if the benefits grid needs an even count, the owner decides which item to drop; ask, do not restyle.
- [x] **Step 4: Run** the test, `tests/theme-tokens.test.ts` and `tests/ui-rules.test.ts` (expected PASS).
- [x] **Step 5: Commit** "Name classes and sharing among the ID benefits".

### Task T4: One-step Share in the Playground, and a guest invitation on shared programs

> **Status 2026-12-14:** one-step Share already existed (`src/components/playground-share.tsx`, WI-19: saves when new or dirty, then opens the share dialog), so only the `/p/[id]` guest invitation was built. Test: `tests/public-link-page.test.tsx`.

**Files:**
- Modify: `src/components/playground-client.tsx` (Share flow)
- Modify: `src/app/p/[id]/page.tsx` (guest box)
- Modify: `src/lib/guide/entries.ts` (entry `share-link` steps)
- Test: `tests/playground-share.test.tsx`, `tests/public-link-page.test.tsx` (new, or extend the existing test that renders `/p/[id]`; find it with `grep -rl "p/\[id\]" tests`)

**Interfaces:**
- Consumes: the Playground's existing explicit save function and `createOwnPublicLink(fileId: number): Promise<PublicLinkResult>` from `src/app/actions/files.ts`.
- Produces: nothing new for other tasks.

**Behaviour:**
- Signed-in learner presses Share on an unsaved or dirty program: a dialog says "Share saves this program to your Drive first." with buttons "Save and share" and "Cancel". "Save and share" runs the same serialized save the Save button uses, then `createOwnPublicLink` with the saved file id, then shows the existing copy-link view. A failed save stops the flow and shows the save error; no link is made.
- Saved and clean program: Share works as today.
- `/p/[id]` for a guest: under the code, a box "Made on PyLabs. Learn Python free, with nothing to install." with links to the first lesson (build the href with `src/lib/routes.ts` on the server) and to `/playground`. Signed-in viewers do not see the box.

- [x] **Step 1: Write the failing tests:** (a) with a dirty program, pressing Share then "Save and share" calls save once and then `createOwnPublicLink` with the returned id; (b) when save rejects, `createOwnPublicLink` is not called and the error text is shown; (c) rendering `/p/[id]` with no user shows the invitation text and a link to `/playground`; with a user it does not.
- [x] **Step 2: Run** `pnpm test tests/playground-share.test.tsx tests/public-link-page.test.tsx` (expected FAIL).
- [x] **Step 3: Implement.** Keep the editor and terminal mounted during the dialog (AGENTS.md, Playground rules). Do not add autosave.
- [x] **Step 4: Run** the same tests plus `tests/playground-save.test.ts` (expected PASS).
- [x] **Step 5: Commit** "Share a Playground program in one step and invite guests from shared links".

### Task T5: Teachers see Lab practice per learner

**Files:**
- Modify: `src/db/queries/classes.ts` (`classRoster`, type `RosterMember`)
- Modify: `src/app/classes/[id]/page.tsx` (new column)
- Modify: `src/lib/guide/entries.ts` (entry `teach-class`: "lessons completed, best quiz scores and Lab tasks solved")
- Modify: `src/app/teachers/page.tsx` (add "Lab tasks solved" to section 2)
- Test: `tests/integration/classes.test.ts`, `tests/security/class-access.test.ts`

**Interfaces:**
- Produces: `RosterMember` gains `lab: { solved: number; revealed: number }`. T6 and T8 read it.

**Query (add to `classRoster`, after the members read):**
```sql
SELECT r.user_id AS userId,
       SUM(CASE WHEN r.status = 'solved' THEN 1 ELSE 0 END) AS solved,
       SUM(CASE WHEN r.status = 'solution_revealed' THEN 1 ELSE 0 END) AS revealed
FROM class_members m JOIN user_exercise_records r ON r.user_id = m.user_id
WHERE m.class_id = ?
GROUP BY r.user_id
```
It uses `exercise_records_user_idx`; it returns at most `MAX_CLASS_MEMBERS` rows. Members with no rows get `{ solved: 0, revealed: 0 }`.

- [x] **Step 1: Write the failing tests:** in `tests/integration/classes.test.ts`, seed a class with two members, insert `user_exercise_records` rows (2 solved and 1 solution_revealed for member A, none for B); assert `classRoster(teacherId, classId)` gives A `{ solved: 2, revealed: 1 }` and B `{ solved: 0, revealed: 0 }`; remove A with `removeClassMember` and assert A is gone. In `tests/security/class-access.test.ts`, assert `classRoster(otherTeacherId, classId)` is `null`.
- [x] **Step 2: Run** `pnpm test tests/integration/classes.test.ts tests/security/class-access.test.ts` (expected FAIL: `lab` undefined).
- [x] **Step 3: Implement** the query and the "Lab tasks" column ("12 solved, 3 answers shown"; use `text-sm text-muted-foreground` for the second part).
- [x] **Step 4: Run** the same tests (expected PASS), `pnpm typecheck`.
- [x] **Step 5: Commit** "Show each learner's Lab practice to the class teacher".

### Task T6: Class summary and CSV export

**Files:**
- Create: `src/lib/class-summary.ts` (pure)
- Create: `src/lib/csv.ts` (pure)
- Create: `src/app/api/classes/[id]/export/route.ts`
- Modify: `src/app/classes/[id]/page.tsx` (summary section, "Download progress (CSV)" link)
- Modify: `openapi.yaml`, `docs/API_REFERENCE.md`, `docs/API_CONTRACTS.md` (new GET path; `pnpm docs:validate` must pass)
- Modify: `src/lib/guide/entries.ts` (entry `teach-class`: steps for the summary and the download)
- Test: `tests/class-summary.test.ts` (new), `tests/csv.test.ts` (new), `tests/security/class-export.test.ts` (new)

**Interfaces:**
- Consumes: `classRoster` and `RosterMember` (with `lab` from T5).
- Produces:
  - `csvCell(value: string | number): string` and `csvRow(values: (string | number)[]): string` in `src/lib/csv.ts`.
  - `classSummary(roster: ClassRoster, lessons: { id: string; title: string }[]): { lessonsDone: { lessonId: string; title: string; done: number }[]; weakQuizzes: { targetId: string; title: string; average: number }[] }` in `src/lib/class-summary.ts`. `weakQuizzes` holds the 3 lesson quizzes with the lowest average best ratio among quizzes at least 3 learners took.
  - Route `GET /api/classes/{id}/export` returning `text/csv; charset=utf-8`.

**Export rules:** teacher only (`classRoster(user.id, id)` not null, else 404); `enforceRateLimit("classes", String(user.id))`; headers `Cache-Control: private, no-store`, `Content-Disposition: attachment; filename="class-<id>-progress.csv"`, `X-Content-Type-Options: nosniff`. Columns: name, joined (YYYY-MM-DD UTC), lessons completed, Lab tasks solved, answers shown, then one column per lesson quiz a learner in the class has taken (best/total). Never include usernames.

- [x] **Step 1: Write the failing tests:** `csvCell("=SUM(A1)")` is `"'=SUM(A1)"` quoted as needed; `csvCell('a,"b"\nc')` is `"a,""b""\nc"` in quotes; cells starting with `+`, `-`, `@`, tab and carriage return are prefixed with `'`. `classSummary` with three learners returns the right `done` counts and the lowest-average quizzes, and ignores quizzes taken by fewer than 3 learners. The route returns 404 for a guest, a member who is not the teacher and another teacher, and 200 with the headers above for the teacher.
- [x] **Step 2: Run** `pnpm test tests/csv.test.ts tests/class-summary.test.ts tests/security/class-export.test.ts` (expected FAIL).
- [x] **Step 3: Implement** the two pure modules, the route and the page section ("How the class is doing": lessons done by how many learners, and "Needs another look": the weak quizzes with links built on the server).
- [x] **Step 4: Run** the tests (expected PASS), `pnpm typecheck`, `pnpm docs:validate`.
- [x] **Step 5: Commit** "Add a class summary and a CSV download for teachers".

### Task T7: Printable join card

**Files:**
- Create: `src/components/class-join-card.tsx` (client component: a "Print join card" button that calls `window.print()`)
- Modify: `src/app/classes/[id]/page.tsx` (render the card for the teacher only; the card is hidden on screen and shown in print with `print:` utilities)
- Modify: `src/lib/guide/entries.ts` (entry `teach-class`, one step "Press Print join card to print the code and the steps for your learners.")
- Test: `tests/class-join-card.test.tsx` (new)

**Card content:** class name (`text-headline`), the code in `font-mono` (`text-page` size), three steps: "Open pylabs.mahadi.net/classes", "Sign in or create a free ID", "Type the code and press Join". Build the address from the canonical host helper in `src/lib/canonical-host.ts`, not a typed string.

- [x] **Step 1: Write the failing test:** render the teacher's card; assert the code and the three steps are present; assert a learner view does not render it.
- [x] **Step 2: Run** `pnpm test tests/class-join-card.test.tsx` (expected FAIL).
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** the test, `tests/theme-tokens.test.ts`, `tests/ui-rules.test.ts` (expected PASS).
- [x] **Step 5: Commit** "Let teachers print a join card for their class".

### Task T18: Say "free certificate" on course pages and link the other practice tools from Labs

**Files:**
- Modify: `src/app/courses/[course]/page.tsx` (one line next to the final exam link: "Pass the final exam with 80% or more and finish every lesson to get a free certificate anyone can check.", with the percentage from `FINAL_PASS_RATIO` in `src/lib/pass-mark.ts`)
- Modify: `src/app/labs/page.tsx` (a closing "Other ways to practise" list: Flashcards `/flashcards`, Review `/review`, and Today's challenge once T13 exists)
- Modify: `src/lib/guide/entries.ts` (entries `courses` and `lab`, one step each)
- Test: `tests/page-smoke.test.tsx` (assert both texts render)

- [x] **Step 1: Write the failing assertions** in `tests/page-smoke.test.tsx`: the course page contains "free certificate" and "80%"; the Labs hub has links to `/flashcards` and `/review`.
- [x] **Step 2: Run** `pnpm test tests/page-smoke.test.tsx` (expected FAIL).
- [x] **Step 3: Implement** with `text-base text-muted-foreground` for the course line and `row-link` items for the list.
- [x] **Step 4: Run** the same test plus `tests/guide-coverage.test.ts` (expected PASS).
- [x] **Step 5: Commit** "Say free certificate on course pages and link practice tools from Labs".

**Phase 1 close:** add one `docs/AGENT_LOG.md` entry for the branch, open the PR, list the gates not run locally (e2e, a11y, visual, `pnpm audit:ui` on `/teachers`, `/classes`, `/classes/[id]`, `/p/[id]`, both themes at 1366x610 and 390x844).

---

## Phase 2: Class depth (branch `claude/class-assignments`)

### Task T8: Assignments with due dates

**Files:**
- Create: `migrations/0047_class_assignments.sql`
- Modify: `src/db/queries/classes.ts` (new functions below)
- Modify: `src/app/actions/classes.ts` (`addClassAssignmentAction`, `removeClassAssignmentAction`)
- Create: `src/components/class-assignment-form.tsx` (client form; receives option lists as props)
- Modify: `src/app/classes/[id]/page.tsx` (teacher: form and table; learner: list)
- Modify: `src/app/dashboard/page.tsx` (one "From your classes" section, shown only when the list is non-empty)
- Modify: `src/lib/guide/limits.ts` (`classAssignments: MAX_CLASS_ASSIGNMENTS`) and `src/lib/guide/entries.ts` (new entry `class-assignments`, area `area-classes`, who `teacher`, plus a learner step in `join-class`)
- Modify: `docs/DATABASE_AND_MIGRATIONS.md`, `docs/ARCHITECTURE.md` (domain table row), `docs/API_CONTRACTS.md` and the Server Action vendor-extension catalog in `openapi.yaml`
- Test: `tests/integration/class-assignments.test.ts` (new; the `test:integration` script already runs the whole `tests/integration` folder), `tests/security/class-access.test.ts`, `tests/class-assignment-status.test.ts` (new, pure)

**Migration (exact):**
```sql
CREATE TABLE IF NOT EXISTS class_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('lesson', 'lesson_quiz', 'module_exam', 'final_exam', 'lab')),
  target_id TEXT NOT NULL CHECK (length(target_id) BETWEEN 1 AND 120),
  note TEXT CHECK (note IS NULL OR length(note) <= 280),
  due_on TEXT CHECK (due_on IS NULL OR due_on GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
  created_at INTEGER NOT NULL,
  UNIQUE (class_id, kind, target_id)
);
CREATE INDEX IF NOT EXISTS class_assignments_class_idx ON class_assignments(class_id, due_on);
```

**Interfaces:**
- Consumes: `RosterMember` from T5; `AssessmentScope` (`"lesson" | "module" | "final"`) from `src/lib/assessment-contract.ts`; `FINAL_PASS_RATIO` from `src/lib/pass-mark.ts`; `parseLabTaskId(id: string): { lessonId: string; taskId: string } | undefined` from `src/lib/lab-tasks.ts`.
- Produces (in `src/db/queries/classes.ts`):
  - `export const MAX_CLASS_ASSIGNMENTS = 100;`
  - `type AssignmentKind = "lesson" | "lesson_quiz" | "module_exam" | "final_exam" | "lab";`
  - `type ClassAssignment = { id: number; kind: AssignmentKind; targetId: string; note: string | null; dueOn: string | null; createdAt: number };`
  - `addClassAssignment(teacherId: number, classId: number, input: { kind: AssignmentKind; targetId: string; note: string | null; dueOn: string | null }): Promise<{ ok: true; id: number } | { ok: false; reason: "not-teacher" | "full" | "duplicate" }>`: one conditional `INSERT ... SELECT ... WHERE EXISTS (teacher owns class) AND (SELECT COUNT(*) ...) < MAX_CLASS_ASSIGNMENTS`, reading the result by `RETURNING id`.
  - `removeClassAssignment(teacherId: number, classId: number, assignmentId: number): Promise<boolean>`.
  - `listClassAssignments(userId: number, classId: number): Promise<ClassAssignment[] | null>`: null unless the user is the teacher or a member (primary read).
  - `assignmentsForLearner(userId: number, todayUtc: string): Promise<(ClassAssignment & { classId: number; className: string })[]>`: assignments from the learner's classes that are overdue or due within 14 days, newest due first, at most 20.
  - `solvedLabTasks(teacherId: number, classId: number, taskIds: string[]): Promise<Map<number, Set<string>> | null>`: for the class teacher only (null otherwise), the solved Lab task ids per member, limited to `taskIds`. Split `taskIds` into chunks of at most 90 bound parameters per statement (D1 allows 100). Used only for `lab` assignments in the teacher table.
- The learner's own done state on the class page and dashboard comes from the progress the page already reads (`progressFor` or `progressSnapshot`, AGENTS.md "Learning writes"); do not add a second progress read.
- Produces (in `src/lib/class-assignment-status.ts`, pure): `assignmentDone(a: ClassAssignment, progress: { lessons: Set<string>; quizzes: Map<string, { best: number; total: number }>; labSolved: Set<string> }, labTaskIds: (lessonId: string) => string[]): boolean`. Rules: `lesson` done when the lesson is completed; `lesson_quiz` when a `lesson` best exists for the target; `module_exam` when the `module` best ratio is at least `FINAL_PASS_RATIO`; `final_exam` when the `final` best ratio is at least `FINAL_PASS_RATIO`; `lab` when every Lab task id of the lesson is solved.
- Server-side validation: `targetId` must exist in the curriculum for its kind (resolve with `src/lib/routes.ts` or the content index on the server). Unknown ids are refused when adding, and shown as "This item is no longer in the course" when listed.
- Due date input: an `<input type="date">`; the action accepts only `YYYY-MM-DD` or empty. "Overdue" means `dueOn < todayUtc` where `todayUtc` is `utcDay()` from `src/lib/ai-budget.ts` (move it to `src/lib/date.ts` and re-export it from `ai-budget.ts` if you touch it; do not write a second helper).

- [x] **Step 1: Write the migration** `migrations/0047_class_assignments.sql` as above and run the migration test that applies the whole chain (find it with `grep -rl "migrations" tests/db tests/*.test.ts | head`); expected PASS with the new table present.
- [x] **Step 2: Write the failing tests:** add, list for teacher and member, refuse for a non-member (null) and another teacher (`not-teacher`), the 101st add returns `full`, the same target twice returns `duplicate`, remove works only for the class teacher, deleting the class removes its assignments, `assignmentsForLearner` omits classes the learner left, an unknown target id in an existing row renders the "no longer in the course" text, and `assignmentDone` covers every kind including a module exam at 79% (not done) and 80% (done).
- [x] **Step 3: Run** `pnpm test tests/integration/class-assignments.test.ts tests/class-assignment-status.test.ts tests/security/class-access.test.ts` (expected FAIL).
- [x] **Step 4: Implement** the queries, the pure status module, the actions (session, rate limit, validation, then the query), the form (client component receiving `{ value, label }[]` option lists from the server page), the teacher table ("Done by 12 of 30") and the learner list (tick, title, due date, link). Dashboard section reads `assignmentsForLearner` only for a signed-in learner.
- [x] **Step 5: Run** the tests (expected PASS), `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test tests/guide-coverage.test.ts`, `pnpm docs:validate`.
- [x] **Step 6: Commit** "Let teachers set assignments with due dates".

### Task T9: Teacher comment on a shared item (needs Q8)

**Files:**
- Create: `migrations/0048_class_share_comments.sql`
- Modify: `src/db/queries/classes.ts`, `src/app/actions/classes.ts`, `src/app/classes/[id]/page.tsx`, `src/lib/guide/entries.ts` (entry `share-with-class`)
- Test: `tests/integration/class-share-comments.test.ts` (new), `tests/security/class-access.test.ts`

**Migration (exact):**
```sql
CREATE TABLE IF NOT EXISTS class_share_comments (
  class_id INTEGER NOT NULL,
  file_id INTEGER NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (class_id, file_id),
  FOREIGN KEY (class_id, file_id) REFERENCES class_file_shares(class_id, file_id) ON DELETE CASCADE
) WITHOUT ROWID;
```

**Interfaces:**
- Produces: `setShareComment(teacherId: number, classId: number, fileId: number, body: string | null): Promise<boolean>` (null deletes) and `shareCommentsFor(userId: number, classId: number): Promise<Map<number, string>>`, returning comments only to the class teacher (all) or to the learner who shared the file (their own).

- [x] **Step 1: Write the failing tests:** the teacher sets a comment; the sharer sees it; another member does not; a non-teacher cannot set one; unsharing the file removes the comment; the learner leaving the class removes it (through the existing leave trigger and the cascade).
- [x] **Step 2: Run** the tests (expected FAIL).
- [x] **Step 3: Implement** the migration, queries, action and a small textarea under each shared file in the teacher view; the sharer sees "Your teacher wrote:" under their own share.
- [x] **Step 4: Run** the tests (expected PASS).
- [x] **Step 5: Commit** "Let a teacher comment privately on a shared file".

### Task T10: Optional class board (needs Q6)

**Files:**
- Create: `migrations/0049_class_board.sql` (`ALTER TABLE classes ADD COLUMN board_enabled INTEGER NOT NULL DEFAULT 0 CHECK (board_enabled IN (0, 1));`)
- Modify: `src/db/queries/classes.ts` (`setClassBoard(teacherId, classId, enabled: boolean): Promise<boolean>`, `classBoard(userId, classId, seasonId: string): Promise<{ name: string; xp: number }[] | null>`)
- Modify: `src/app/actions/classes.ts`, `src/app/classes/[id]/page.tsx`, `src/lib/guide/entries.ts`
- Test: `tests/integration/class-board.test.ts` (new)

**Rules:** off by default; read on primary; members only; eligible learners only (`included` and active, the same eligibility the season boards use); season id from `src/lib/xp/seasons.ts`; names through `src/lib/public-name.ts` short names; at most `MAX_CLASS_MEMBERS` rows; no rank stored.

- [x] **Step 1: Write the failing tests:** board null when off; ordered by season XP when on; a learner with leaderboard opt-out is left out; a removed learner is gone; a non-member gets null.
- [x] **Step 2: Run** (expected FAIL). **Step 3: Implement.** **Step 4: Run** (expected PASS).
- [x] **Step 5: Commit** "Add an optional class board that teachers can switch on".

---

## Phase 3: Sharing reach (branch `claude/sharing-reach`)

### Task T11: Embed a shared program (needs Q4)

**Files:**
- Create: `src/app/p/[id]/embed/page.tsx` (code card, Run, output, "Open on PyLabs" link; no header, no footer, no sign-in)
- Modify: `src/middleware.ts` (send `frame-ancestors *` and no `X-Frame-Options` only for `/p/<id>/embed`; every other route keeps its current framing rules), `src/lib/security-headers.ts` if headers are built there
- Modify: the share dialog in `src/components/playground-client.tsx` and Files (show an `<iframe>` snippet)
- Modify: `src/lib/guide/entries.ts` (entry `share-link`), `docs/AUTHENTICATION_AND_SECURITY.md` or `docs/IMPLEMENTATION_RUNNER.md` (framing note)
- Test: `tests/security/embed-headers.test.ts` (new), `tests/public-link-page.test.tsx`

**Before coding:** read `docs/IMPLEMENTATION_RUNNER.md` and the runner origin checks; the runner iframe's parent stays the PyLabs origin, so its exact-origin checks must keep passing. Query Context7 for the installed Next middleware and headers API.

- [x] **Step 1: Write the failing tests:** `/p/<id>/embed` responds with `frame-ancestors *`; `/p/<id>` and `/playground` keep their current framing headers; a revoked link's embed shows "This program is no longer shared" and no code; the embed sets no cookie.
- [x] **Step 2: Run** (expected FAIL). **Step 3: Implement.** **Step 4: Run** `pnpm test tests/security/embed-headers.test.ts` and `pnpm test:security` (expected PASS).
- [x] **Step 5: Commit** "Let teachers embed a shared program on their own site".

### Task T12: Admin-approved gallery (needs Q5)

**Files:**
- Create: `migrations/0050_public_link_gallery.sql`:
  ```sql
  ALTER TABLE public_code_links ADD COLUMN gallery_state TEXT CHECK (gallery_state IS NULL OR gallery_state IN ('requested', 'approved', 'rejected'));
  ALTER TABLE public_code_links ADD COLUMN gallery_title TEXT CHECK (gallery_title IS NULL OR length(gallery_title) BETWEEN 1 AND 80);
  ALTER TABLE public_code_links ADD COLUMN gallery_at INTEGER;
  CREATE INDEX IF NOT EXISTS public_code_links_gallery ON public_code_links(gallery_state, gallery_at) WHERE revoked_at IS NULL;
  ```
- Modify: `src/db/queries/files.ts` (`requestGallery(userId, linkId, title)`, `withdrawGallery(userId, linkId)`, `setGalleryState(adminId, linkId, state)`, `listGallery(limit: number)` returning at most 60 approved, unrevoked links with title and code size, never names)
- Modify: `src/app/actions/files.ts`, `src/app/admin/files/page.tsx` (queue section), `src/app/playground/page.tsx` (a "Made by learners" list below the editor), `src/lib/guide/entries.ts` (entries `share-link`, `admin-files`)
- Test: `tests/integration/public-link-gallery.test.ts` (new), `tests/security/admin-access.test.ts` or the existing admin security test

**Rules:** opt-in per link; only the exact admin approves; revoking the link removes it at once (the query filters `revoked_at IS NULL`); no learner names, no usernames; items link to `/p/[id]`, which stays noindex.

- [x] **Step 1: Write the failing tests** for request, approve, reject, revoke, the 60-item bound and the absence of any name field in `listGallery` rows.
- [x] **Step 2: Run** (expected FAIL). **Step 3: Implement.** **Step 4: Run** (expected PASS).
- [x] **Step 5: Commit** "Add an admin-approved gallery of shared programs".

---

## Phase 4: Practice and content (branch `claude/practice-and-content`)

### Task T13: Daily challenge

**Files:**
- Create: `src/lib/daily-challenge.ts`
- Modify: `src/app/labs/page.tsx` (a "Today's challenge" card at the top, href built on the server), `src/app/dashboard/page.tsx` (one line in Today's warm-up)
- Modify: `src/lib/guide/entries.ts` (entry `lab`, one step)
- Test: `tests/daily-challenge.test.ts` (new)

**Interfaces:**
- Produces: `dailyChallengeId(dateUtc: string, taskIds: readonly string[]): string`. It hashes `dateUtc` (FNV-1a 32-bit over the UTF-8 bytes) to an index into `taskIds` sorted ascending. The server passes only lesson Lab tasks of kinds `write`, `complete`, `fix` and `predict` (names from `LAB_TASK_KINDS` in `src/lib/lab-tasks.ts`).

- [x] **Step 1: Write the failing tests:** the same date gives the same id; ids come only from the input; over 60 consecutive dates at least 40 distinct ids appear for a 420-task input; input order does not change the result.
- [x] **Step 2: Run** (expected FAIL). **Step 3: Implement.** No database, no XP, no new activity record.
- [x] **Step 4: Run** (expected PASS). **Step 5: Commit** "Add a daily Lab challenge".

### Task T14: "Python words" flashcard deck

**Files:**
- Modify: `src/app/flashcards/page.tsx` (one extra deck built on the server from the lesson glossaries)
- Modify: `src/components/flashcard-deck.tsx` only if a deck item needs a front/back shape the component does not yet accept
- Modify: `src/lib/guide/entries.ts` (entry `flashcards`)
- Test: `tests/flashcards-words.test.ts` (new)

**Interfaces:**
- Produces: `glossaryCards(lessons): { id: string; front: string; back: string }[]` in `src/lib/glossary-cards.ts`, de-duplicated by term (case-insensitive), sorted by first lesson order, ids `word:<term>`.

- [x] **Step 1: Write the failing tests:** duplicates collapse to one card; every card has a non-empty front and back; ids start with `word:`; "Still learning" on a word card does not call the review writer (review stays for quiz questions).
- [x] **Step 2: Run** (expected FAIL). **Step 3: Implement.** **Step 4: Run** (expected PASS).
- [x] **Step 5: Commit** "Add a Python words flashcard deck from the lesson glossaries".

### Task T15: Exam skills module (needs Q7; content task)

**Files:**
- Read first: `content/CONTENT_SPEC.md`, `content/course-plan.json`, `docs/THREE_COURSE_PLAN.md`, one existing lesson file such as `content/lessons/lists.json`
- Create: five lessons in `content/lessons/`: `standard-algorithms.json` (linear search, bubble sort, totalling, counting, minimum, maximum, average), `validation-checks.json` (range, length, type, presence, format, check digit), `test-data.json` (normal, abnormal, extreme, boundary), `two-d-lists.json`, `pseudocode-to-python.json`
- Create: matching quiz files in `content/quizzes/` and Lab tasks, trace tasks included
- Modify: `content/course-plan.json`, the module file for the new module, `content/cheatsheets.json`
- Run: `pnpm content` (regenerates `src/content/*`; never hand-edit generated JSON)
- Test: the existing content validation tests (`pnpm test tests/content` or the files `grep -rl CONTENT_SPEC tests` finds)

- [x] **Step 1:** Write a content plan for the five lessons (objectives, sections, 12 quiz questions each, 7 Lab tasks each with at least 2 trace tasks) in `docs/superpowers/plans/` and get the owner's yes on it.
- [x] **Step 2:** Write the lessons and questions to `CONTENT_SPEC.md`. Plain words for school students; no em dashes.
- [x] **Step 3:** Run `pnpm content`, then the content tests (expected PASS); confirm `src/content/stats.json` counts went up and that Home and `llms.txt` numbers come from `STATS` (update `public/llms.txt` by hand only where it states numbers).
- [x] **Step 4: Commit** "Add an exam skills module".

### Task T16: Spike: NumPy and Matplotlib in the runner

**Files:** read only, plus a short findings note `docs/superpowers/specs/2026-12-numpy-matplotlib-spike.md`.

- [x] **Step 1:** Read `runner/pyodide-manifest.json`, `runner/public/runtime.mjs` and `docs/IMPLEMENTATION_RUNNER.md`. Answer: are the NumPy and Matplotlib wheels self-hosted with verified hashes; can the runner load them from its own origin with no new egress; what is the download size; how would a Matplotlib figure reach the page (PNG bytes through the existing bounded output channel, like turtle's marked JSON line).
- [x] **Step 2:** Write the note with a yes or no recommendation and the security review items. No code change in this task.
- [x] **Step 3: Commit** the note.

---

## Phase 5: Help (branch `claude/ai-hints-production`)

### Task T17: AI hints in production (needs Q3)

**Files:**
- Modify: `wrangler.jsonc` (top-level `"AI_HINTS_ENABLED": "true"`; keep `"AI_HINTS_PER_STUDENT_PER_DAY": "5"`)
- Modify: `src/lib/guide/entries.ts` (entry `lab-help` tip: drop "Where it is switched on")
- Modify: `docs/TESTING_EVIDENCE.md` (the owner's review of 20 staging hints, with date)

- [x] **Step 1:** The owner reads 20 hints on staging across write, complete, fix, refactor and challenge tasks (AI hints skip trace and predict) and records the result. Owner approved Phase 5 on 2026-12-14.
- [x] **Step 2:** Flip the flag and update the guide tip. Confirm the privacy page text about Workers AI still matches (`src/app/privacy/page.tsx`, "Cloudflare Workers AI (when AI hints are on)").
- [x] **Step 3:** Run `pnpm test tests/guide-coverage.test.ts` and the AI hint tests (`grep -rl ai-hint tests`) (expected PASS).
- [x] **Step 4: Commit** "Switch on AI hints in production". Deploying stays with the owner.

---

## Phase 6: Outside the code (owner actions, no agent commits)

- [ ] Re-submit the sitemap in Google Search Console and Bing Webmaster Tools after `/teachers` is live.
- [ ] Post the `/teachers` page where computing teachers discuss Trinket replacements.
- [ ] After a month, compare class creations and joins with the month before (admin console counts), and record it in `docs/TESTING_EVIDENCE.md` as a measured result, not a claim.

---

## Order and dependencies

| Task | Needs | Can run alongside |
|---|---|---|
| T1 | - (Trinket section done after Q2, 2026-12-14) | T2, T4, T5 |
| T2 | T1 merged or on the same branch | T4, T5 |
| T3 | Q1, T1 | T4, T5 |
| T4 | - | T1, T2, T5 |
| T5 | - | T1, T2, T4 |
| T6 | T5 | T7 |
| T7 | - | T6 |
| T18 | - (the challenge link waits for T13) | T1, T4, T5 |
| T8 | T5 | - |
| T9 | Q8, T8 merged (same files) | - |
| T10 | Q6, T8 merged (same files) | - |
| T11 | Q4, T4 | T12 |
| T12 | Q5, T4 | T11 |
| T13 | - | T14, T15, T16 |
| T14 | - | T13, T15, T16 |
| T15 | Q7 | T13, T14, T16 |
| T16 | - | T13, T14, T15 |
| T17 | Q3 | anything |

Tasks that share `src/app/classes/[id]/page.tsx` (T5 to T10) run one at a time. Tasks that share `src/lib/guide/entries.ts` merge their guide edits by hand; never overwrite another task's entry.
