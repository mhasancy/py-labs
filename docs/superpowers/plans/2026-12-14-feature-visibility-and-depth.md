# Feature Visibility and Depth Implementation Plan

## Owner answers

| Question | Answer | Date |
| --- | --- | --- |
| R1 Home text (third hero link, two ID items) | Yes | 2026-12-14 |
| R2 Projects in the More menu | Yes | 2026-12-14 |
| R5 Announce each batch (at most once a fortnight) | Yes | 2026-12-14 |
| R3 Guest practice on lesson quizzes | Yes | 2026-12-14 |
| R4 Quiz pools of 18, 12 drawn | Yes, after V14 ships | 2026-12-14 |
| R6 Replace Google links with PyLabs links | Yes | 2026-12-14 |
| R7 First new module | Data structures and algorithms | 2026-12-14 |

V0 closed 2026-12-14: PR 132 merged, deployed, live `data-dgst` count is 0 (see `docs/TESTING_EVIDENCE.md`).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every PyLabs feature findable by the people it is for, fix the production fault that hides the Playground from guests, then deepen quizzes and content.

**Architecture:** Phase A fixes the deploy-time guest prerender. Phase B adds findability with no database change except two indexed existence reads for new accounts: a feature index in search, contextual guide links, plain-words guide with a "What's new" list, guest explainers, practice links, flashcard defaults, a dashboard challenge card and first-week checklist, and page copy. Phases C to E wait on owner answers and touch Home, the header, assessment and content.

**Tech Stack:** Next.js (installed version, read `node_modules/next/dist/docs/` first), React server components, OpenNext on Cloudflare Workers, D1 through `src/db/client.ts`, Vitest, Tailwind tokens from `src/app/globals.css` and `src/app/system.css`.

**Spec:** [docs/FEATURE_VISIBILITY_REVIEW_2026-12-14.md](../../FEATURE_VISIBILITY_REVIEW_2026-12-14.md). Every task cites the report section it implements. Read the report, `AGENTS.md`, `CLAUDE.md` and `docs/DESIGN_SYSTEM.md` ("Rules for agents", "Speed", "Definition of done") before the first task.

## Global Constraints

- Never commit to `main`. One branch per phase as named below; merge through a PR with green CI. Do not bypass `script/git-hooks/pre-commit`.
- Before any work, write your task list in `docs/AGENT_LOG.md` (new entry, template at the top) and tick it after each task; the same entry records files, rationale, risks, rollback and evidence links. Pass this rule to every subagent.
- Results of runs go only to `docs/TESTING_EVIDENCE.md`; the log entry links them.
- Run only the scoped Vitest files each task names, plus `pnpm typecheck` and `pnpm lint --max-warnings=0` once per phase. Do not run full e2e, visual, a11y or the full suite (owner rule); list them in the PR as gates not run.
- Before code that calls a library or platform API (Next, React, Vitest, Wrangler, OpenNext), query Context7 for the version pinned in `package.json`; installed docs win on conflict. Pass this rule to every subagent that writes code.
- UI: colour only from token families and neutrals in `src/app/globals.css`; text and space only from roles in `src/app/system.css` (no `text-lg`, `font-bold`, `p-5`, hex values, palette classes, opacity modifiers, `dark:` colour classes, pixel text sizes). Links use `@/components/link`, never `next/link`. `tests/theme-tokens.test.ts` and `tests/ui-rules.test.ts` must pass.
- Home (`src/app/page.tsx`), the header and the footer change only after the owner's yes (questions R1, R2 in the report, section 11).
- Every new or changed page, feature, limit or button name updates `src/lib/guide/entries.ts` in the same change; numbers the server enforces come through `src/lib/guide/limits.ts`, never typed. `tests/guide-coverage.test.ts` must pass.
- Client components never import `src/lib/routes.ts` or the curriculum; server pages pass hrefs as props. Pure URL helpers go in `src/lib/course-url.ts`.
- No em dash (U+2014) anywhere, including tests and commit messages. No `Sparkles` or sparkle-like icons.
- No new XP, no progression locks, no polling. Authorization and assessment decisions read primary; display-only reads may use `rawReadGet`/`rawReadAll`.
- Migrations: none are planned. If one becomes necessary, it is a new file after the highest number in `migrations/`, never an edit.
- After code changes, run `graphify update .` (AST only).

## Review Focus

1. **A guest page that reads the database during the deploy prerender.** Expected: the stored copy never contains a failed boundary; the page is skipped and renders live. Pinned in V0 (`failedBoundary` tests).
2. **Search for a feature word that is also Python** ("class", "share", "files"). Expected: the feature row comes first, lessons follow. Pinned in V1 (`featureSearch ranks the feature first for a Python word`).
3. **Admin-only guide entries.** Expected: never in search results, never linked from learner pages. Pinned in V1 and V2 tests.
4. **A learner older than 14 days, or with every checklist item done.** Expected: no checklist and no extra database reads. Pinned in V7 (`firstWeekChecklist` null cases and `isFirstWeek`, which gates the two reads).
5. **A guest on a quiz page, a module page or a lesson outro for a module with no flashcard deck** (a module whose questions are all excluded kinds). Expected: no broken deck link; the link opens a deck that exists. Pinned in V6 (`flashcardModuleIds` test) and used by V5, which builds a deck link only for ids in that set.

---

## Phase A: Fix the guest Playground (branch `claude/fix-guest-playground-prerender`)

Report sections 1 (finding 1) and 3. Ship this alone and ask the owner to deploy at once.

### Task V0: Never ship a prerendered page with a failed part

**Files:**
- Modify: `script/prerender-guest-pages.mjs` (export `failedBoundary`, add it to the skip reasons)
- Create: `src/app/playground/made-by-learners.tsx` (move `MadeByLearners` out of `page.tsx`, export it)
- Modify: `src/app/playground/page.tsx` (import it)
- Test: `tests/guest-html-cache.test.ts` (already imports from the prerender script), `tests/playground-gallery.test.tsx` (new)

**Interfaces:**
- Produces: `export function failedBoundary(body: string): boolean` in `script/prerender-guest-pages.mjs`. True when the body holds a `data-dgst="X"` whose X does not start with `NEXT_REDIRECT`, `NEXT_NOT_FOUND` or `NEXT_HTTP_ERROR_FALLBACK`.
- Produces: `export async function MadeByLearners(): Promise<JSX.Element | null>` in `src/app/playground/made-by-learners.tsx`.

- [x] **Step 1: Write the failing tests**

```ts
// tests/guest-html-cache.test.ts (add)
it("failedBoundary flags a streamed server error", () => {
  expect(failedBoundary('<!--$!--><template data-dgst="1217652408"></template><!--/$-->')).toBe(true);
});
it("failedBoundary ignores redirects and not-found markers", () => {
  expect(failedBoundary('<template data-dgst="NEXT_REDIRECT;replace;/signin;307;"></template>')).toBe(false);
  expect(failedBoundary('<template data-dgst="NEXT_HTTP_ERROR_FALLBACK;404"></template>')).toBe(false);
  expect(failedBoundary("<main>fine</main>")).toBe(false);
});
```

```tsx
// tests/playground-gallery.test.tsx
vi.mock("@/db/queries/files", () => ({ listGallery: vi.fn() })); // the page imports listGallery from here
it("renders nothing when the gallery read fails", async () => {
  listGallery.mockRejectedValueOnce(new Error("no such column"));
  expect(await MadeByLearners()).toBeNull();
});
it("renders titles, never names, when items exist", async () => {
  listGallery.mockResolvedValueOnce([{ id: "abc", title: "Spiral" }]);
  render((await MadeByLearners())!);
  expect(screen.getByRole("heading", { name: "Made by learners" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Spiral" })).toHaveAttribute("href", "/p/abc");
});
```

- [x] **Step 2: Run** `pnpm test tests/guest-html-cache.test.ts tests/playground-gallery.test.tsx`. Expected: FAIL (`failedBoundary` is not exported; `MadeByLearners` module missing).
- [x] **Step 3: Implement.** In the prerender script's reason chain, after the nonce check, add `: failedBoundary(body) ? "a part failed to render" : null`. In `MadeByLearners`, catch a rejected `listGallery(GALLERY_SHOWN)` and return `null` (the section is optional decoration; the page must never fail because of it). Keep the `publicLinkPath(item.id)` link and copy unchanged.
- [x] **Step 4: Run** the same command. Expected: PASS.
- [x] **Step 5: Commit** `git add script/prerender-guest-pages.mjs src/app/playground tests/guest-html-cache.test.ts tests/playground-gallery.test.tsx docs/AGENT_LOG.md` then `git commit -m "Skip prerendered pages with a failed part and keep the Playground up when the gallery read fails"`.
- [x] **Step 6: Owner deploys** (`pnpm build:cf` and the usual production deploy from `README.md`). The prerender log must list `/playground` as built (the gallery read no longer throws) or as skipped with "a part failed to render"; either is safe.
- [x] **Step 7: After the deploy, confirm once:** `curl -s -H "accept: text/html" https://pylabs.mahadi.net/playground | grep -c 'data-dgst'` prints `0`. Record the result in `docs/TESTING_EVIDENCE.md`.

---

## Phase B: Findability (branch `claude/findability`, from `main` after Phase A merges)

### Task V1: Search finds parts of PyLabs (report 5.2)

**Files:**
- Create: `src/lib/guide/feature-search.ts`
- Modify: `src/app/search/page.tsx`
- Modify: `src/lib/guide/entries.ts` (entry `search`: say it also finds parts of PyLabs)
- Test: `tests/feature-search.test.ts`

**Interfaces:**
- Consumes: `guideEntries(limits: GuideLimits): GuideEntry[]` and `entryText(entry)` from `src/lib/guide/entries.ts`; `guideLimits(): GuideLimits` from `src/lib/guide/limits.ts`.
- Produces: `export type FeatureHit = { id: string; title: string; href: string; what: string; who: GuideAudience }` and `export function featureSearch(query: string, entries: GuideEntry[], limit = 4): FeatureHit[]`.

- [x] **Step 1: Write the failing test** `tests/feature-search.test.ts`:

```ts
const entries = guideEntries(guideLimits());
it.each([["flashcards", "flashcards"], ["certificate", "certificates"], ["share", "share-link"], ["files", "drive"], ["review", "review"]])(
  "featureSearch(%s) puts %s first", (q, id) => expect(featureSearch(q, entries)[0]?.id).toBe(id));
it("featureSearch ranks the feature first for a Python word", () => {
  expect(featureSearch("class", entries).map((h) => h.id).slice(0, 2)).toEqual(expect.arrayContaining(["join-class"]));
});
it("never returns admin entries", () => {
  expect(featureSearch("admin", entries).every((h) => h.who !== "admin")).toBe(true);
});
it("returns nothing for an empty or one-letter query", () => {
  expect(featureSearch("", entries)).toEqual([]);
  expect(featureSearch("a", entries)).toEqual([]);
});
it("links to the entry's main page, else its guide anchor", () => {
  const hit = featureSearch("flashcards", entries)[0];
  expect(hit.href).toBe("/flashcards");
});
```

- [x] **Step 2: Run** `pnpm test tests/feature-search.test.ts`. Expected: FAIL (module missing).
- [x] **Step 3: Implement `featureSearch`.** Lower-case the trimmed query; return `[]` under 2 characters. Skip `who === "admin"`. Score: title contains the phrase 40, `what` contains it 15, `entryText(entry)` contains it 5; keep scores of at least 15; sort by score, then by the entries' guide order (stable sort, so "files" finds the Drive before "Report unsafe code or files"); `href` is `entry.links[0]?.href ?? \`/guide#f-${entry.id}\``.
- [x] **Step 4: Wire the page.** In `src/app/search/page.tsx` (server component), compute `featureSearch(query, guideEntries(guideLimits()))` beside `searchContent(query)`. When there are hits, render a list headed "Parts of PyLabs" (`text-title`, `row-link` rows with the title in `text-item` and `what` in `text-sm text-muted-foreground`) above the curriculum results. The empty state gains a second line: "Looking for a part of PyLabs? Open the guide." linking `/guide`. Do not import guide entries into any client component.
- [x] **Step 5: Run** `pnpm test tests/feature-search.test.ts tests/search-labs-quizzes.test.ts tests/guide-coverage.test.ts`. Expected: PASS.
- [x] **Step 6: Commit** `git commit -m "Search finds parts of PyLabs, not only Python"` with the files above.

### Task V2: "How this works" beside each feature (report 5.3)

**Files:**
- Create: `src/components/guide-link.tsx`
- Modify (one `<GuideLink>` under each page's `PageHero` lede): `src/components/lab/lab-hub.tsx` (id `lab`), `src/app/quizzes/(hub)/page.tsx` (`lesson-quizzes`), `src/app/flashcards/page.tsx` (`flashcards`), `src/app/review/page.tsx` (`review`), `src/app/playground/page.tsx` (`playground`), `src/app/files/page.tsx` (`drive`), `src/app/notes/page.tsx` (`notes`), `src/app/classes/page.tsx` (`join-class`), `src/app/classes/[id]/page.tsx` (`teach-class` for the teacher view, `share-with-class` for a member), `src/app/leaderboard/page.tsx` (`leaderboard`), `src/app/certificates/page.tsx` (`certificates`), `src/app/dashboard/page.tsx` (`dashboard`), `src/app/xp/page.tsx` (`xp`), `src/app/achievements/page.tsx` (`achievements`)
- Test: `tests/guide-link-ids.test.ts`

**Interfaces:**
- Produces: `export function GuideLink({ id, label }: { id: string; label: string }): JSX.Element` rendering `<Link href={\`/guide#f-${id}\`} className="text-link text-sm">{label}</Link>`. Labels: "How the Lab works", "How quizzes work", "How flashcards work", "How review works", "How the playground works", "How your Drive works", "How notes work", "How classes work", "How teaching a class works", "How sharing with a class works", "How the leaderboard works", "How certificates work", "How the dashboard works", "How XP works", "How badges work".

- [x] **Step 1: Write the failing test** `tests/guide-link-ids.test.ts`: read every file under `src/` for `<GuideLink id="([a-z-]+)"`; assert each id is in `guideEntries(guideLimits()).map((e) => e.id)` and none has `who === "admin"`; assert each of the 14 files listed above contains `<GuideLink`.
- [x] **Step 2: Run** `pnpm test tests/guide-link-ids.test.ts`. Expected: FAIL.
- [x] **Step 3: Create the component and add one link per page.** `lab-hub.tsx` is shared with the Labs page; if it is a client component, the import of `GuideLink` is still allowed (it imports only `@/components/link`).
- [x] **Step 4: Run** `pnpm test tests/guide-link-ids.test.ts tests/theme-tokens.test.ts tests/ui-rules.test.ts`. Expected: PASS.
- [x] **Step 5: Commit** `git commit -m "Link each feature page to its guide entry"`.

### Task V3: Plain-words guide and "What's new" (report 5.4)

**Files:**
- Modify: `src/components/guide-client.tsx` (the "How it works" layer)
- Create: `src/lib/guide/whats-new.ts`
- Modify: `src/app/guide/page.tsx` (render What's new above `GuideClient`, server side)
- Test: `tests/guide-plain-words.test.ts`, `tests/whats-new.test.ts`

**Interfaces:**
- Produces: `export type WhatsNewItem = { date: string; entryId: string; text: string }` and `export const WHATS_NEW: readonly WhatsNewItem[]` (newest first, at most 8, dates `YYYY-MM-DD`).

- [x] **Step 1: Write the failing tests.**
  - `tests/guide-plain-words.test.ts`: the source of `src/components/guide-client.tsx` contains none of `"WebAssembly"`, `"Client-side"`, `"Conflict and duplicate"`, `"Personalized learning profile"`, `"Pro tips"`, `"cloud Drive"`, `"(FAQ)"`.
  - `tests/whats-new.test.ts`: `WHATS_NEW.length` is 1 to 8; every `date` matches `/^\d{4}-\d{2}-\d{2}$/` and dates never increase down the list; every `entryId` is a guide entry id; no `text` contains U+2014.
- [x] **Step 2: Run** `pnpm test tests/guide-plain-words.test.ts tests/whats-new.test.ts`. Expected: FAIL.
- [x] **Step 3: Rewrite the "How it works" layer.** Section titles become: "Make your free ID", "Courses and lessons", "The playground and saving", "Quizzes, exams and certificates", "Your Drive and sharing files", "Practice: Labs, examples and flashcards", "XP, levels, seasons and boards", "Keeping your account safe", "Shortcuts", "Text size and easier reading", "Feedback and help", "Questions people ask". Sub-headings: "Username-first account" to "A username is enough", "Personalized learning profile" to "It remembers where you are", "Client-side WebAssembly execution" to "Python runs in your browser", "Cloud saving" to "Save to your Drive", "Conflict and duplicate protection" to "Saving twice never loses work", "Interactive console (input)" to "Programs can ask questions", "Customizable editor" to "Change how the editor looks". Rewrite each paragraph in the guide's style (plain words, one idea a sentence, facts checked against the current code; remove any claim the code does not back).
- [x] **Step 4: Add `WHATS_NEW`** with these items, all dated `2026-12-14`: `teach-class` ("A page for teachers, and class tools: set work with due dates, see Lab practice, download progress, print a join card."), `class-assignments` ("Teachers can set lessons, Labs and quizzes as class work with a due date."), `share-link` ("Share a program in one step, embed it on another web page, or offer it to the gallery."), `lab` ("A daily Lab challenge, the same for everyone."), `flashcards` ("A Python words deck for quick revision."), `courses` ("A new Exam Skills module: standard algorithms, validation, test data, 2D lists and pseudocode."), `lab-help` ("Signed in, ask AI for a hint after a Lab check fails."). Add an item for each Phase B task as it ships, dropping the oldest past 8.
- [x] **Step 5: Render What's new** in `src/app/guide/page.tsx` above `GuideClient`: heading "What's new" (`text-title`), a list of rows "date, text, link to `/guide#f-<entryId>`". Never import `whats-new.ts` into a client component (AGENTS.md, UI speed).
- [x] **Step 6: Run** `pnpm test tests/guide-plain-words.test.ts tests/whats-new.test.ts tests/guide-page.test.tsx tests/guide-coverage.test.ts`. Expected: PASS.
- [x] **Step 7: Commit** `git commit -m "Write the guide's overview in plain words and add What's new"`.

### Task V4: Guests meet an explainer on Review and Files (report 5.5)

**Files:**
- Modify: `src/app/review/page.tsx`, `src/app/files/page.tsx` (replace the guest redirect with a guest view, as `GuestClasses` does in `src/app/classes/page.tsx`)
- Test: `tests/review-guest.test.tsx`, `tests/files-guest.test.tsx` (copy the mocking pattern of `tests/classes-guest.test.tsx`)

**Interfaces:**
- Consumes: `signInPath(next: string)` from `src/lib/session.ts`; `guideLimits().storageMb`.

- [x] **Step 1: Write the failing tests.** With `currentUser` mocked to `null`:
  - Review page renders heading "Spaced review", text containing "come back", a link with name "Sign in" to `await signInPath("/review")`, and a link named "Try flashcards now" to `/flashcards`; `redirect` is not called.
  - Files page renders heading "Your Drive", text containing `${guideLimits().storageMb} MB`, a "Sign in" link to `await signInPath("/files")`, and a "Create a free ID" link to `/signup`; `redirect` is not called.
- [x] **Step 2: Run** `pnpm test tests/review-guest.test.tsx tests/files-guest.test.tsx`. Expected: FAIL (the pages redirect).
- [x] **Step 3: Implement** `GuestReview({ signIn }: { signIn: string })` and `GuestFiles({ signIn, storageMb }: { signIn: string; storageMb: number })` in their page files: `PageHero` with the heading, two or three `text-base text-muted-foreground` sentences, then the buttons from the kit. Signed-in behaviour is unchanged. `/dashboard` and `/account` keep their redirects.
- [x] **Step 4: Run** the two tests plus `tests/guide-coverage.test.ts`. Expected: PASS.
- [x] **Step 5: Commit** `git commit -m "Show guests what Review and the Drive are instead of a silent redirect"`.

### Task V5: Flashcards linked where learning happens (report 5.6)

**Files:**
- Modify: `src/lib/course-url.ts` (add the helper)
- Modify: `src/app/courses/[course]/[module]/page.tsx` (action row: "Flashcards" after "Cheat sheet")
- Modify: `src/components/lesson-outro.tsx` and the lesson page that renders it (new prop)
- Modify: `src/components/quiz-runner.tsx` and the server quiz pages under `src/app/quizzes/[course]/[module]/[lesson]/` (new optional prop, guest branch only)
- Test: `tests/flashcard-links.test.tsx`

**Interfaces:**
- Produces: `export function flashcardsDeckHref(moduleId: string): string` returning `/flashcards?deck=${encodeURIComponent(moduleId)}` (pure, client-safe).
- Produces: `LessonOutro` prop `flashcardsHref?: string`; `QuizRunner` prop `practiceHref?: string`.
- Consumes (V6): `flashcardModuleIds(): Promise<Set<string>>` to decide whether a module has a deck.

- [x] **Step 1: Write the failing tests** in `tests/flashcard-links.test.tsx`: `flashcardsDeckHref("flow")` is `"/flashcards?deck=flow"`; `LessonOutro` with `flashcardsHref="/flashcards?deck=flow"` renders a link named "Practise with flashcards" to it and renders no such link without the prop; `QuizRunner` rendered for a guest in quiz mode with `practiceHref` shows a link named "Practise these questions as flashcards, no ID needed"; in exam mode it shows none.
- [x] **Step 2: Run** `pnpm test tests/flashcard-links.test.tsx`. Expected: FAIL.
- [x] **Step 3: Implement.** Server pages compute the href only when `(await flashcardModuleIds()).has(moduleId)` (V6) and pass it down; the module page adds a `ButtonLink` "Flashcards" with the `Layers` icon. Keep the existing "Sign in to take this quiz" text.
- [x] **Step 4: Run** `pnpm test tests/flashcard-links.test.tsx tests/ui-rules.test.ts tests/legacy-paths.test.ts`. Expected: PASS.
- [x] **Step 5: Update guide entries** `flashcards`, `lesson-page`, `lesson-quizzes` with one step each naming the new link. Run `pnpm test tests/guide-coverage.test.ts`.
- [x] **Step 6: Commit** `git commit -m "Link each module's flashcards from its module, lessons and quizzes"`.

### Task V6: Flashcard defaults and card kinds (report 5.7)

Do V6 before V5: V5 consumes `flashcardModuleIds`.

**Files:**
- Create: `src/lib/flashcard-cards.ts`
- Modify: `src/app/flashcards/page.tsx` (filter cards, counts in copy come from the arrays)
- Modify: `src/components/flashcard-deck.tsx` (default deck)
- Test: `tests/flashcard-cards.test.ts`, `tests/flashcard-initial-deck.test.tsx` (add a case)

**Interfaces:**
- Produces: `export const FLASHCARD_EXCLUDED_KINDS: ReadonlySet<string>` (`"order-lines"`, `"match-output"`), `export function flashcardQuestions<T extends { kind: string }>(questions: T[]): T[]`, and `export async function flashcardModuleIds(): Promise<Set<string>>` (modules with at least one card after filtering).

- [x] **Step 1: Write the failing tests.** `flashcardModuleIds()` equals the set of module ids that keep at least one card after filtering (compute the expected set from `moduleQuestions`). `flashcardQuestions` drops `order-lines` and `match-output` and keeps the 7 other kinds in order. Across all modules the total card count equals the number of quiz questions minus those two kinds (compute both from `moduleQuestions`; do not type 650). `FlashcardDeck` with no `initialDeckId` opens `decks[0]` (Getting Started), not "All modules"; with `initialDeckId="all"` it opens all.
- [x] **Step 2: Run** `pnpm test tests/flashcard-cards.test.ts tests/flashcard-initial-deck.test.tsx`. Expected: FAIL.
- [x] **Step 3: Implement.** Apply `flashcardQuestions` in the page's deck builder before `publicQuestion`. Any page copy that states a card count reads it from the built decks. `revealFlashcardAnswer` and `gradeFlashcard` stay as they are (they accept any real question id). In `FlashcardDeck`, an absent or unknown `initialDeckId` opens the first deck; "All modules" stays in the deck menu.
- [x] **Step 4: Run** the two tests plus `tests/flashcard-piles.test.ts tests/flashcard-stable-shuffle.test.tsx tests/flashcards-words.test.ts`. Expected: PASS.
- [x] **Step 5: Update** the `flashcards` guide entry so it names no card count and says the first deck opens first. Commit `git commit -m "Open the first flashcard deck and leave out cards you cannot answer in your head"`.

### Task V7: Dashboard challenge card and first-week checklist (report 5.8)

**Files:**
- Create: `src/lib/first-week.ts`
- Modify: `src/db/queries/files.ts` (add `userHasAnyFile`), `src/db/queries/classes.ts` (add `userInAnyClass`)
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/lib/guide/entries.ts` (entry `dashboard`)
- Test: `tests/first-week.test.ts`, `tests/db/queries/first-week-reads.test.ts`

**Interfaces:**
- Produces: `export const FIRST_WEEK_MS = 14 * 86_400_000`; `export function isFirstWeek(createdAt: number, now: number): boolean` (the dashboard calls it to decide whether to make the two extra reads); `export type FirstWeekId = "lesson" | "lab" | "quiz" | "review" | "file" | "class"`; `export type FirstWeekItem = { id: FirstWeekId; label: string; href: string; done: boolean }`; `export function firstWeekChecklist(input: { createdAt: number; now: number; progress: Pick<ProgressSnapshot, "lessons" | "exercises" | "quizzes">; reviewTotal: number; hasFile: boolean; inClass: boolean; hrefs: Record<FirstWeekId, string> }): FirstWeekItem[] | null`.
- Produces: `export async function userHasAnyFile(userId: number): Promise<boolean>` (files the Files page lists; reuse its WHERE conditions; `LIMIT 1`; uses `files_user_idx`) and `export async function userInAnyClass(userId: number): Promise<boolean>` (a `class_members` row or a `classes.teacher_id` row; `LIMIT 1`; uses `class_members_user_idx` and `classes_teacher_idx`). Both are display-only and use `rawReadGet`.
- Labels, in this order: "Finish a lesson", "Pass a Lab task", "Take a lesson quiz", "Practise with flashcards or review", "Save a program to your Drive", "Join a class or start one". The Playground is left out on purpose: a Run sends no request, so the server cannot know.

- [x] **Step 1: Write the failing tests.**
  - `tests/first-week.test.ts`: `isFirstWeek(0, FIRST_WEEK_MS - 1)` is true and `isFirstWeek(0, FIRST_WEEK_MS)` is false; `firstWeekChecklist` returns `null` when `now - createdAt >= FIRST_WEEK_MS`; returns `null` when every item is done; with one completed lesson, item `lesson` is done and the rest are not; `review` is done when `reviewTotal > 0`; items keep the order above.
  - `tests/db/queries/first-week-reads.test.ts` (real migrated SQLite, as the other files in `tests/db/queries/`): a new user has no file and no class; after inserting a listed file row `userHasAnyFile` is true; after joining a class `userInAnyClass` is true; a teacher with a class and no membership is true.
- [x] **Step 2: Run** `pnpm test tests/first-week.test.ts tests/db/queries/first-week-reads.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement** the function and the two queries. Confirm `user.createdAt` is in milliseconds (`src/db/queries/users.ts`) before comparing.
- [x] **Step 4: Dashboard.** Only when `isFirstWeek(user.createdAt, Date.now())`, add `userHasAnyFile(user.id)` and `userInAnyClass(user.id)` to the existing `Promise.all`; otherwise pass `false` without reading. Render the checklist (when not null) as a `section` headed "Your first week" (`text-subtitle`) under the next-lesson block: each row a `row-link` with a check state and the label. Turn the daily challenge line into its own small section headed "Today's challenge" with the kind and lesson title, a `ButtonLink` "Try today's challenge", and "Done today" when passed; keep `data-testid="text-daily-challenge"` on the line.
- [x] **Step 5: Run** the two tests plus `tests/theme-tokens.test.ts tests/ui-rules.test.ts tests/guide-coverage.test.ts`. Expected: PASS.
- [x] **Step 6: Update** the `dashboard` guide entry (one step for "Your first week", one for "Today's challenge"). Commit `git commit -m "Show today's challenge as a card and a first-week checklist for new learners"`.

### Task V8: Pages say what they can do (report 5.9)

**Files:**
- Modify: `src/app/playground/page.tsx` (the "A free online Python compiler" list)
- Modify: `src/components/lab/lab-hub.tsx` (intro paragraph)
- Modify: `src/app/courses/page.tsx` (the sentence about the final exam)
- Test: `tests/feature-copy.test.tsx`

- [x] **Step 1: Write the failing test.** Render each piece (mock data access as the existing page tests do) and assert text: the Playground list contains "turtle", "step through", "share" and "embed"; the Lab hub intro contains "ask AI for a hint"; the Courses page contains "free certificate".
- [x] **Step 2: Run** `pnpm test tests/feature-copy.test.tsx`. Expected: FAIL.
- [x] **Step 3: Edit copy.** Playground, three new list items: "Draw with turtle: import turtle and the drawing appears beside the output." "Step through a program one line at a time and watch each name change." "Share a read-only link, or embed the program on your own web page." Lab hub, one sentence: "Signed in, you can also ask AI for a hint after a check fails." (no number: the daily limit is an environment value; the guide's `lab-help` entry already explains it). Courses: "each course ends with a final exam and a free certificate".
- [x] **Step 4: Run** the test plus `tests/guide-coverage.test.ts`. Expected: PASS.
- [x] **Step 5: Commit** `git commit -m "Say what the Playground, Lab and courses can do"`.

### Phase B close

- [x] Run `pnpm typecheck` and `pnpm lint --max-warnings=0`. Expected: no errors.
- [x] Add one `WHATS_NEW` item for the phase ("Search finds parts of PyLabs, and each page links to its help.", entry `search`).
- [x] (PR 133, merged) Open the PR; list gates not run (full suite, e2e, a11y, visual, `pnpm audit:ui`) in its body; end the body with the attribution line from the session reminder.

---

## Phase C: Owner-gated surfaces (branch `claude/owner-surfaces`). Wait for R1, R2, R5.

### Task V9: Home names teachers, AI hints and flashcards (R1)

**Files:** Modify `src/app/page.tsx`; Test `tests/home-showcase.test.tsx`.

- [x] **Step 1: Write the failing test:** Home renders a link named "I teach a class" to `/teachers`; "What an ID gets you" contains an item heading "AI hints when you are stuck" and one "Flashcards and review".
- [x] **Step 2: Run** `pnpm test tests/home-showcase.test.tsx`. Expected: FAIL.
- [x] **Step 3: Implement**, text only, inside existing structures: the link sits after "Open playground" as a `text-link` (not a third button); the two items reuse the existing item component. The list grows from 10 to 12 items, which keeps 2, 3 and 4 column grids even; keep every existing item.
- [x] **Step 4: Run** the test plus `tests/theme-tokens.test.ts tests/ui-rules.test.ts`. Expected: PASS. **Step 5: Commit** `git commit -m "Name teachers, AI hints and flashcards on Home"`.

### Task V10: Projects in the More menu (R2)

**Files:** Modify `src/components/shell/nav-items.ts` (add to `MORE_NAV`: `{ href: "/projects", label: "Projects", icon: "courses", description: "Guided projects to build", match: ["/projects"], testId: "link-more-projects" }`); Test: extend the existing nav test, or `tests/more-nav.test.ts` asserting `MORE_NAV.some((i) => i.href === "/projects")`.

- [x] Write the test, run it (FAIL), add the item, run it with `tests/guide-coverage.test.ts` (PASS; the `projects` guide entry already exists), commit `git commit -m "Add Projects to the More menu"`.

### Task V11: Announce each batch (R5, owner action)

- [x] (Done by the owner 2026-12-15; it worked.) After Phase B deploys, the admin opens `/admin/notifications`, chooses "everyone" and sends at most 400 characters, for example: "New on PyLabs: search now finds features, every page links to its help, flashcards sit on each module page, and new learners get a first-week checklist. See What's new in the guide." Learners see it once, on their next page. No code.

---

## Phase D: Quiz depth (branch `claude/guest-quiz-practice`). Wait for R3; V13 waits for R4.

### Task V12: Guest practice on lesson quizzes (R3)

**Files:**
- Create: `src/app/actions/guest-practice-quiz.ts`
- Modify: `src/components/quiz-runner.tsx` (guest practice mode), the lesson quiz server page (pass public questions to guests)
- Modify: `src/lib/guide/entries.ts` (`lesson-quizzes`: guests can practise, nothing is saved)
- Test: `tests/guest-practice-quiz.test.ts`

**Interfaces:**
- Consumes: `scoreSelections(questions, selections)` from `src/lib/assessment.ts` (the same marker finalization uses; never write a second one), the public question projection the flashcards page uses (`publicQuestion`), and the per-IP learning budget in `src/lib/rate-limit.ts`.
- Produces: `export async function markGuestPractice(input: unknown): Promise<ActionResult<{ correct: number; total: number; perQuestion: { id: string; correct: boolean; explanation: string; answer: unknown }[] }>>`.

- [x] **Step 1: Write the failing tests:** a lesson quiz target with valid selections returns the same `correct` count `scoreSelections` gives; a module exam or final target is refused; an unknown target or question id is refused; it writes no row (assert no call to any `src/db/queries/learning` writer and no `xp_ledger` write); the budget refusal returns `{ ok: false }` with a plain message.
- [x] **Step 2: Run** `pnpm test tests/guest-practice-quiz.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement.** Validate the input shape strictly (bounded string ids, at most the quiz's question count). Mark with the current revision's keys. Return explanations only after marking, as for signed-in learners. In `QuizRunner`, a guest sees "Practise this quiz" (not "Start quiz") above the sign-in prompt, and the result screen says "Practice only: nothing was saved and no XP was earned. Sign in to keep your score."
- [x] **Step 4: Run** the test plus `tests/guide-coverage.test.ts`; add the file to the `pnpm test:security` list in `package.json` (it is a new unauthenticated action). Expected: PASS.
- [x] **Step 5: Commit** `git commit -m "Let guests practise a lesson quiz, marked on the server and never saved"`.

### Task V13: Larger question pools (R4)

- [x] **Step 1:** Write a content plan `docs/superpowers/plans/YYYY-MM-DD-quiz-pools-content-plan.md` in the shape of `2026-12-14-exam-skills-module-content-plan.md`: per lesson, six new questions keeping the kind mix (one more each of predict-output, concept, spot-the-bug, fill-blank, multi-select, true-false), every code answer run in real Python. Get the owner's yes.
- [x] **Step 2:** Write the plan for drawing: the server draws 12 per attempt with the fixed kind mix and stores the drawn ids on the issued attempt, so finalization marks only drawn questions. Find the issuing code from `finalizeQuizAttempt` in `src/lib/assessment.ts` before writing it; any schema change is a new migration. This task gets its own plan file once Step 1 is approved.

---

## Phase E: Content depth (one branch per module). Wait for R7.

### Tasks V14 to V16: New modules

Each module follows the T15 path: a content plan for owner approval, then content files under `content/`, `pnpm content`, quiz validation, cheat sheet rows, guide and `WHATS_NEW` updates.

- [x] **V14, Data structures and algorithms** (recommended first, Python in Depth): binary search, insertion sort, merge sort, stacks, queues, a plain-words Big-O. Trace-table Labs for each.
- [x] **V15, Testing and tidy code** (Practical Python): `assert` recap, `unittest`, `doctest`, dataclasses, `enum`.
- [x] **V16, Data and databases** (Practical Python, after the runner spike note confirms NumPy and Matplotlib from pinned self-hosted wheels): `sqlite3`, a first NumPy array, a Matplotlib chart.
- [x] **V16b, Matplotlib charts** (deferred from V16): plan `2026-12-15-matplotlib-charts-plan.md`, G1 to G6 approved 2026-12-15 and built in PR 144.
- [x] Separately, under R6: replace each lesson's Google search links with PyLabs reference, cheat sheet and project links, keeping at most one python.org link.

---

## Phase F: Measure (owner action, no code)

### Task V17: Read page views before and after

- [x] (Not taken before the deploy; the owner reads the numbers informally, 2026-12-15.) Before Phase B deploys, note 7-day page views in Cloudflare Web Analytics (already on: the site posts to `/cdn-cgi/rum`) for `/flashcards`, `/review`, `/search`, `/guide`, `/teachers`, `/classes`, `/playground`.
- [x] (Owner tracks informally; nothing is recorded here, 2026-12-15.) Two weeks after, note the same paths. Record both in `docs/TESTING_EVIDENCE.md` under a "Feature visibility" heading. No per-learner tracking is added.

---

## Self-review notes

- Spec coverage: report findings 1 to 7 map to V0, V1 to V8 (walls), V3 and V11 (what's new), V2 and V3 (guide), V5 (practice links), V6 (flashcards), V12 to V16 (quiz and content). Owner questions R1 to R7 gate V9, V10, V12, V11, V13, R6 links and V14 to V16.
- Names used across tasks: `failedBoundary`, `MadeByLearners`, `featureSearch`, `FeatureHit`, `GuideLink`, `WHATS_NEW`, `WhatsNewItem`, `flashcardsDeckHref`, `flashcardQuestions`, `flashcardModuleIds`, `FLASHCARD_EXCLUDED_KINDS`, `firstWeekChecklist`, `FIRST_WEEK_MS`, `isFirstWeek`, `userHasAnyFile`, `userInAnyClass`, `markGuestPractice`.
