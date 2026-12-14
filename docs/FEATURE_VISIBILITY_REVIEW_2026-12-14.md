# PyLabs feature visibility, content and competitor review (second pass)

- **Date:** 2026-12-14 (evening, after PRs 125 to 131 were merged and deployed)
- **Written by:** Claude Code (Claude Opus 5.5). Research and planning only. No product code changed in this pass.
- **Execution plan:** [docs/superpowers/plans/2026-12-14-feature-visibility-and-depth.md](superpowers/plans/2026-12-14-feature-visibility-and-depth.md). The plan argues from this report. Read both before you start any task in it.
- **First pass:** [docs/COMPETITOR_REVIEW_2026-12.md](COMPETITOR_REVIEW_2026-12.md) and its plan. Every task in that plan (T1 to T18) has shipped. This report does not repeat its findings; it starts where that work ended.
- **Owner question:** Features exist on the site but people still do not see them. How can they be shown better? Are more features needed? Are the content, quizzes, flashcards, files, navigation and UI good enough? How does everything compare with competitors? What is best, what can be better and what is missing?

---

## 1. The short version

### Seven findings

1. **A production fault hides the Playground from guests (P0).** On 2026-12-14 a signed-out visitor who opens `/playground` sees "This page could not load" (React error 441, digest `1217652408`). The Home page's "Open playground" button leads there. The cause is the deploy-time guest prerender: it rendered the page on the deploying computer, the "Made by learners" gallery read failed there, and the stored copy carries a failed Suspense boundary (`<template data-dgst="1217652408">`). In the browser React tries to rebuild that server-only part and the whole page fails. A fresh render (`/playground?fresh=1`) works. Fix this before anything else (plan task V0).
2. **The features are built, but four walls stand between a visitor and most of them.**
   - **Wall 1, buried:** Review, Flashcards, Classes, Cheat sheets and Reference live only in the More menu. Projects and Interview questions are in no menu at all. The teachers page is linked only from the footer and the guest Classes page.
   - **Wall 2, silent sign-in bounce:** a guest who opens Review (listed in the More menu) or Files is sent to the sign-in page with no word about what the page offers. The first pass fixed this for Classes only.
   - **Wall 3, only in one state:** "Ask AI for a hint" appears only under a failed Lab check. The daily challenge on the dashboard is one line of small muted text. The gallery shows only when approved programs exist. Teacher tools appear only after a class exists. Nobody is told these exist before they meet the state.
   - **Wall 4, not findable:** site search covers lessons, Labs, quizzes, reference and cheat sheets only. Searching "flashcards", "certificate" or "turtle" returns "No matches found". Searching "share" or "class" returns Python lessons about classes and sharing values, not the features.
3. **Nobody who already uses the site is told what is new.** There is no "What's new" anywhere. The one-time message system (`user_messages`, admin "Send a message" to everyone) can already announce new features at no code cost, but it has not been used for that.
4. **The guide is complete but disconnected.** No page links to its own guide entry, so help is never where the question is. The guide's first layer ("How it works", in `src/components/guide-client.tsx`) uses words like "Client-side WebAssembly execution" and "Conflict and duplicate protection", which school students will not read.
5. **Practice tools are not linked where learning happens.** A module page links its Lab, quizzes, exam and cheat sheet, but not its own flashcard deck. The lesson's "Where to go next" links Quiz, Lab and Review, but not flashcards. A guest on a quiz page can read the 12 questions but not answer them, and is not offered the flashcards that would let them practise the same questions without an ID.
6. **Content is consistent and well made, but short and uniform.** 65 lessons, about 9 hours 8 minutes (548 minutes), against Boot.dev's 167-lesson beginner course (about 30 hours) and freeCodeCamp's Python certification (5 projects and a 50-question exam). Every lesson quiz is the same 12-question template (one each of syntax, true or false, spot the bug, choose all, fill the blank, order the lines and match the output, plus about three "what does this print" and two concept questions), and a retake shows the same 12 questions. Missing topics that competitors and school syllabuses teach: unit testing, dataclasses and enums, searching and sorting beyond the exam skills module (binary search, insertion sort, merge sort), stacks and queues, `sqlite3`, and data work with NumPy and Matplotlib.
7. **Flashcards need a better first card.** "All modules" is the default deck and shuffles all 780 cards, so a beginner's first card can be an advanced regular-expression matching question with a scrolling back. 130 of the 780 cards are "order the lines" and "match the output" questions, which do not work as flashcards.

### What to do, in order (details in the plan)

1. **V0:** fix the guest Playground fault and add a prerender guard so a failed part never ships again. Redeploy.
2. **Findability, no database change:** search finds features (V1), every feature page links to its guide entry (V2), plain-words guide plus a "What's new" section (V3), guest explainers for Review and Files (V4), flashcards linked from module, lesson and quiz pages (V5), better flashcard defaults (V6), a visible daily challenge and a first-week checklist on the dashboard (V7), and the Playground and Lab pages naming what they can do (V8).
3. **Owner-gated surfaces:** a teacher entry on Home, AI hints and flashcards named on Home, Projects in the More menu, and an announcement message (V9 to V11).
4. **Quiz and practice depth:** guest quiz practice that is marked but not saved, and larger question pools so a retake differs (V12, V13).
5. **Content depth:** a data structures and algorithms module, a testing and tidy code module, `sqlite3`, and data lessons once the runner spike allows (V14 to V16).
6. **Measure:** read page views per path in Cloudflare Web Analytics before and after (V17, owner action, no code).

---

## 2. How this pass was done

- **Live site, as a guest.** The built-in browser opened `https://pylabs.mahadi.net` on 2026-12-14 at 1366 by 768 and read Home, Courses, a module page (`/courses/python-foundations/flow`), a lesson (`/courses/python-foundations/flow/for-loop`), Labs, Quizzes and a lesson quiz, Flashcards (one card flipped), Playground, Search (five queries) and Guide. Each public page that the deploy prerenders was fetched once and searched for failed Suspense boundaries (`data-dgst`).
- **Code.** Navigation (`src/components/shell/nav-items.ts`), dashboard (`src/app/dashboard/page.tsx`), search (`src/content/index.ts`, `searchContent`), guide (`src/lib/guide/entries.ts`, `src/components/guide-client.tsx`), flashcards (`src/app/flashcards/page.tsx`, `src/components/flashcard-deck.tsx`), the guest cache and prerender (`src/lib/guest-html-cache.ts`, `script/prerender-guest-pages.mjs`), the Playground page (`src/app/playground/page.tsx`), the AI hint (`src/components/ai-hint.tsx`), the 19 module files under `content/` and the 65 quiz files under `content/quizzes/`.
- **Web.** Competitor product pages and 2026 reviews, read through web search on 2026-12-14. Every competitor fact in section 7 names its source in section 13. Facts marked "(not re-checked)" were not confirmed in this pass.
- **Not done.** The signed-in pages were read from code, not walked live: the browser pane was signed out and agents never type passwords. No mobile walk-through (the header on phones was read from code). No learner or teacher was interviewed and no traffic data was read. No competitor account was created.

---

## 3. The P0 fault: guest Playground

| | |
|---|---|
| What a guest sees | "Something went wrong. This page could not load. Reference: 1217652408" on `/playground` |
| Console | `Minified React error #441` ("An error occurred in the Server Components render") |
| Where it comes from | The stored guest copy of `/playground` (`/__guest-prerender/…page.gz`, built by `script/prerender-guest-pages.mjs` at deploy) contains `<!--$!--><template data-dgst="1217652408"></template><!--/$-->` right after the "New to Python?" paragraph, where `<Suspense><MadeByLearners /></Suspense>` sits in `src/app/playground/page.tsx` |
| Why | `MadeByLearners` awaits `listGallery(GALLERY_SHOWN)`. On the deploying computer that read failed, React streamed the boundary as an error, and the prerender script stored it because it checks only status, content type, cookies, the guest-cache header and the nonce. In the browser React cannot rebuild a server component, so the error reaches the page's error boundary. |
| Proof it is the stored copy | `/playground?fresh=1` (a query key the guest cache does not accept, so the app renders it fresh) has no `data-dgst` and works. `/playground` with `Accept: text/html` has one. |
| Other pages | Of the 29 public pages checked (every guest-cache prefix plus a course, module, lesson, Lab, quiz and the exam skills module), only `/playground` had a failed boundary. `/review` carries `NEXT_REDIRECT`, which is a normal sign-in redirect, not a fault. |
| Who is hit | Every signed-out visitor with default settings, in every data centre, since the deploy. Home's second button, the header's Playground link, the guide and the lesson pages all lead there. |
| Fix | Plan task V0: the prerender script skips any page whose body holds a `data-dgst` other than Next's redirect and not-found markers, and `MadeByLearners` returns nothing when the read fails. Then redeploy. |

---

## 4. Where each feature is shown today

"Shown to a guest" means a signed-out visitor can see that the feature exists without reading the guide. Walls are numbered as in section 1.

| Feature | Where it is linked today | Shown to a guest? | Walls | Plan task |
|---|---|---|---|---|
| Playground | Header, Home hero button, lessons | Link yes, page broken | P0 | V0 |
| Turtle drawing, step-through, live `input()` | Lesson activities; the Playground page text names only `input()` and the standard library | Barely | 1, 4 | V1, V8 |
| Share a program with a link | Home "What an ID gets you", Playground note | Yes, as one line | 3, 4 | V1, V8 |
| Embed a shared program on another site | Guide entry only | No | 1, 3, 4 | V8 |
| "Made by learners" gallery | Playground page, only when approved items exist | No (and P0) | 3 | V0 |
| Labs, seven task kinds, hint ladder | Header, Home | Yes | - | - |
| AI hints (on in production since PR 131) | Appears under a failed Lab check, signed in only | No | 3, 4 | V8, V9 |
| "What does this error mean?" | Under an error in the editor | No | 3, 4 | V1, V8 |
| Daily challenge | Labs hub card; dashboard as one muted line | Yes on Labs | 3 | V7 |
| Lesson quizzes, module exams, finals, placement | Header, lesson tabs | Yes, but cannot answer | 2 | V5, V12 |
| Flashcards (19 module decks and Python words) | More menu, footer, dashboard warm-up | Only in the More menu | 1, 4 | V1, V5, V6, V9 |
| Spaced review | More menu, lesson outro, dashboard | Menu link bounces to sign-in | 1, 2, 4 | V1, V4 |
| Cheat sheets, Python reference | More menu, module page, lesson | Yes | 1 | V1 |
| Guided projects | Courses page sentence ("See the Python projects") | Barely | 1, 4 | V1, V10 |
| Interview questions | No menu; sitemap only | No | 1, 4 | V1, V10 |
| Exam skills module | Courses, Labs, Quizzes lists | Yes, as a module title | 4 | V1 |
| Drive (files) | Home "What an ID gets you", profile menu | Profile link bounces to sign-in | 2, 4 | V1, V4 |
| Notes | Home, dock button, profile menu | Yes | 4 | V1 |
| Classes, assignments, class board, CSV, join card | More menu ("Join or run a free class"), Home, guest explainer | Yes since T2 | 3 | V9 |
| Teachers page | Footer, guest Classes page | Footer only | 1, 4 | V1, V9 |
| Certificates (free, verifiable) | Home numbers, Courses, profile menu | Yes, but "free" is not said on Courses | 4 | V1 |
| XP, levels, seasons, boards, badges, streak freezes | Home, More menu (Leaderboard), profile | Yes | - | - |
| Offline reading and install as an app | Guide only | No | 4 | V1 |
| Text size, dark mode, keyboard shortcuts | Header controls, guide | Partly | 4 | V1 |
| What's new | Nowhere | No | all | V3, V11 |

---

## 5. How to show the features better

The rule behind every fix here: help should arrive **when and where the learner needs it** ("pull revelations", NN/G) and **as small tips in context, not one long tour** (Apple Human Interface Guidelines, Onboarding). Empty states and guest pages are the cheapest place to explain a feature, because they have nothing else to show.

### 5.1 Fix the fault first (V0)
A broken Playground undoes every other showcase change. See section 3.

### 5.2 Search finds features, not only Python (V1)
- Add one search document per guide entry (title, its `what` sentence and steps) with kind "feature", linking to the entry's main page (`links[0]`) or, for features without a page, to `/guide#f-<id>`.
- Rank a feature whose title matches above a lesson whose text merely mentions the word, so "flashcards", "share", "certificate", "turtle", "class" and "files" each put the feature first.
- The empty-result message ("Try a method name such as append") gains a second line: "Looking for a part of PyLabs? Open the guide."

### 5.3 "How this works" on every feature page (V2)
- A small server component `<GuideLink id="flashcards" />` renders a text link "How flashcards work" to `/guide#f-flashcards`. It sits under the `PageHero` lede on each feature page: Labs, Quizzes, Flashcards, Review, Playground, Files, Notes, Classes, a class page, Leaderboard, Certificates, Dashboard, XP and Achievements.
- A test reads the guide entries and fails if a linked id does not exist.

### 5.4 A plain-words guide and a "What's new" section (V3)
- Rewrite the twelve "How it works" headings and paragraphs in `src/components/guide-client.tsx` in the guide's own style (plain words, one idea a sentence). For example "Client-side WebAssembly execution" becomes "Python runs in your browser"; "Conflict and duplicate protection" becomes "Saving twice never loses work".
- Add "What's new" at the top of `/guide`: the last eight changes, newest first, each with a date, one sentence and a link to its guide entry. The list lives in `src/lib/guide/whats-new.ts`; a test fails if an item names a guide entry that does not exist.
- The admin sends one short message to all learners for each batch (V11), so returning learners hear about it once, with no new code.

### 5.5 Guests meet an explainer, never a silent bounce (V4)
Use the T2 pattern (`GuestClasses` in `src/app/classes/page.tsx`) for:
- `/review`: what spaced review is, that missed quiz questions come back on a schedule, a sign-in button and a "Try flashcards now, no ID needed" link.
- `/files`: what the Drive holds (limits from `src/lib/guide/limits.ts`, never typed), that it opens programs in the Playground and shares with a class, and a sign-in button.
`/dashboard` and `/account` keep their redirect: they have nothing to show a guest.

### 5.6 Practice tools where learning happens (V5)
- The module page action row gains "Flashcards" (`/flashcards?deck=<module id>`), after "Cheat sheet".
- The lesson outro (`src/components/lesson-outro.tsx`) gains "Practise with flashcards" for the lesson's module deck.
- The guest quiz prompt (`src/components/quiz-runner.tsx`, "Sign in to take this quiz") gains "Practise these questions as flashcards, no ID needed", with the href passed in by the server page.

### 5.7 Better flashcard defaults (V6)
- Open the first module deck of Python Foundations by default, or, for a signed-in learner, the deck of the module they are working in. "All modules" stays one choice away.
- Leave "order the lines" and "match the output" questions out of flashcards (130 cards), because a card must be answerable in your head. Show the real count from code (650 quiz cards plus the Python words deck), never a typed number.

### 5.8 Dashboard: show the day's reasons to come back (V7)
- The daily challenge becomes its own small card with a button ("Try today's challenge"), not a muted line inside the warm-up.
- A first-week checklist for learners whose account is under 14 days old: finish a lesson, pass a Lab task, take a quiz, run the Playground, flip flashcards, save a file, join a class. Each item is ticked from data the dashboard already reads or from existing per-user rows; the checklist hides itself when every item is done or the account is 14 days old. No new table, no new write, no polling.

### 5.9 Pages say what they can do (V8)
- Playground page text names turtle drawing, step-through, full view, sharing a link and embedding on a teacher's site.
- Lab hub intro and the guide's "Hints when you are stuck" entry say that signed-in learners can ask AI for a hint after a failed check, with the daily limit read from code.
- The Courses page says "free certificate" where it mentions the final exam.

### 5.10 Owner-gated surfaces (V9 to V11)
Home, the header and the footer change only with the owner's yes (AGENTS.md, UI rules). Recommended, text only, no restyle:
- Home hero: a quiet third link "I teach a class" to `/teachers` (the persona split Brilliant uses: "I'm a learner" and "I'm a parent or teacher").
- Home "What an ID gets you": one item for AI hints and one for flashcards and review.
- More menu: add "Projects" ("Guided projects to build"), so every learning page is in a menu.
- Announcement: the admin sends "New on PyLabs" messages through the existing one-time message.

---

## 6. Area by area: content, lessons, quizzes, flashcards, files and the rest

Verdicts: **Ahead** (better than most free rivals), **On par**, **Behind**, **Missing**.

### 6.1 Content and lessons: Ahead on interactivity, Behind on length and topics
- **PyLabs:** 3 courses, 19 modules, 65 lessons, about 9 hours of reading time. A lesson page is rich: up to 18 sections, a toolkit, picture it, draw, try it, watch it run, compare, guess, misconceptions, worked examples, pitfalls, real-world uses, takeaways, common questions and a cheat sheet. Exam Skills (standard algorithms, validation, test data, 2D lists, pseudocode to Python) shipped as module 7 of Python Foundations.
- **Rivals:** Boot.dev about 30 hours for beginners alone; freeCodeCamp's Python certification asks for 5 projects and a 50-question exam; Exercism's Python track has 146 exercises in 17 concepts; Programiz PRO sells recursion and "Master DSA with Python" paths.
- **Missing topics, in order of value for PyLabs' learners:** data structures and algorithms beyond the exam module (binary search, insertion and merge sort, stacks, queues, a plain-words Big-O), unit testing (`unittest`, `doctest`), dataclasses and `enum`, `sqlite3` (it runs in Pyodide), data with NumPy and Matplotlib (after the runner spike), and simple games with turtle.
- **Better:** one new module at a time, each with a content plan the owner approves first, as T15 did (V14 to V16).
- **Smaller fixes:** each lesson's "What else you can search for and explore" sends learners to Google searches. For school students, link to the site's own reference, cheat sheets and projects first, and keep at most one outside link (python.org) per lesson (owner question R6).

### 6.2 Labs: Ahead
- 460 lesson Lab tasks and 175 Module Lab tasks in seven kinds, trace tables, a gentle hint ladder, AI hints after a failed check, a daily challenge. Few free rivals mark trace tables.
- **Better:** say that AI hints exist before a learner fails (V8). Show the daily challenge on the dashboard as a card (V7).

### 6.3 Quizzes and exams: Ahead on trust, Behind on variety and guest access
- **PyLabs:** 780 server-marked questions in 9 kinds, keys hidden until the end, a pass mark of 80%, retakes that pay only the improvement, free finals and certificates.
- **Gaps:** every lesson uses one fixed 12-question template and a retake repeats the same questions, so a learner can pass the second time from memory. Guests can read the questions but not answer them. freeCodeCamp's module quiz asks 20 questions and needs 18 right; W3Schools lets anyone try its quiz.
- **Better:** guest practice mode that the server marks but never saves or rewards (V12, owner question R3). Larger pools (18 per lesson, 12 drawn per attempt by the server) so a retake differs (V13, owner question R4).

### 6.4 Flashcards and review: Ahead on review, On par on flashcards
- **PyLabs:** 19 module decks built from quiz questions, an 85-card Python words deck, "Still learning" feeds spaced review when signed in. Codecademy keeps spaced-repetition practice on paid plans; Boot.dev builds it into its "training grounds".
- **Gaps:** default deck and unsuitable card kinds (section 5.7); decks not linked from module, lesson and quiz pages (5.6); review is hidden behind a silent sign-in bounce for guests (5.5).

### 6.5 Playground: On par, Ahead on safety
- Real CPython, live `input()`, turtle, step-through, full view, share, embed, safe isolated runner. Code.org's Python Lab and Raspberry Pi's Code Classroom offer free browser Python for schools; Programiz PRO adds a visualiser; one source says Mimo's Playground runs several files and NumPy, pandas and Matplotlib (not re-checked).
- **Gaps:** the P0 fault; the page text names none of turtle, step-through, share or embed (5.9); one file per program; no data libraries yet (runner spike note exists).

### 6.6 Files, Drive and notes: Ahead
- 100 MiB Drive, 56 file types, notes on any page, sharing with a class, teacher comments on shared files. Rivals rarely give free learners storage.
- **Gaps:** a guest who opens Files is bounced (5.5); search cannot find "files" or "notes" as features (5.2).

### 6.7 Classes: Ahead on price, On par on basics
- Free classes, no learner email needed, assignments with due dates, Lab practice view, class summary, CSV export, printable join card, class board (off by default), private teacher comments.
- **Rivals now:** CodeHS's free teacher account adds classes, assignments and autograders, with AI grading, gradebook and LMS links on Pro. Raspberry Pi's Code Classroom (renamed on 2026-10-26) is free and imports classes from Google Classroom. Pickcode Pro, W3Schools Academy and DataCamp Classrooms charge.
- **Not recommended now:** Google Classroom import (outside integration, review and privacy work). Revisit if teachers ask.

### 6.8 Motivation: On par
- XP for verified learning, levels, four-month seasons, boards with short names and opt-out, badges, streak freezes, daily goal, class board. Boot.dev adds quests with chests and leagues; Sololearn and Mimo have leagues. Seasons were an owner decision; no change recommended beyond the first-week checklist (V7), which gives new learners concrete goals without new XP.

### 6.9 Certificates: Ahead, under-said
- Free and verifiable. Codecademy, Programiz PRO and Sololearn keep certificates on paid plans; freeCodeCamp is the main free equal. Say "free" on the Courses page (V8).

### 6.10 AI help: On par since PR 131, but invisible
- Codecademy (paid plans), Boot.dev ("Boots"), Sololearn (MAX plan), Programiz PRO ("sensAI") and Brilliant ("Koji") all advertise AI help. PyLabs now gives 5 AI hints a day free, but no page says so before a learner fails a check (V8, V9).

### 6.11 Navigation and UI: Good bones, a crowded More menu
- Four primary links (Courses, Labs, Quizzes, Playground) are right. The More menu carries six links plus the guide; Projects and Interview questions sit in no menu (V10).
- Each lesson page is long (about 5,700 px at 1366 wide) with up to 18 sections; the in-page table of contents ("Toolkit, Inside a loop, Picture it, Draw, Try it, Watch it run, Compare, Guess, Misconceptions, Notes, Takeaways") helps. No change recommended without a learner test.

### 6.12 Search and help: Behind
- Search is curriculum-only (5.2). The guide is complete but never linked in context (5.3) and its first layer is written for developers (5.4). Rivals that do this well put help beside the task (CodeHS "Docs" tab in the editor; Boot.dev's in-course "spellbook").

### 6.13 Community and sharing: Ahead on safety, deliberately small
- Read-only links, report button, noindex, admin-approved gallery with no names. Codédex, Programiz and Sololearn show learners' programs with names; for school-age learners PyLabs' choice is right. Keep it.

---

## 7. Competitors: what changed or was confirmed on 2026-12-14

This adds to the table in the first review, section 4. Prices are as the sources stated them.

| Platform | New or confirmed facts | Lesson for PyLabs |
|---|---|---|
| freeCodeCamp | "Try the coding challenge of the day" on its learn page. Python certification: 5 required projects and a 50-question exam in a separate exam app. A module runs lessons with three comprehension questions, workshops, labs, a review page and a 20-question quiz that needs 18 right. | Daily challenge already matched. Consider larger quiz pools (V13). |
| Boot.dev | Daily "quests" (a points goal that gives a chest), leagues, achievements, a "spellbook" of course notes, "training grounds" with personalised challenges and spaced repetition, an AI companion. | A first-week checklist gives the same "what to do today" pull without paid loot (V7). |
| Codecademy | Spaced-repetition "personalised practice" is on Plus and Pro, not Basic. Workspaces for projects. AI Learning Assistant on paid plans. Certificates on paid plans. | Say loudly that PyLabs' review, AI hints and certificates are free (V8, V9). |
| Sololearn | Course content free; PRO $69.99 a year or $12.99 a month; MAX $119.88 a year with AI that explains wrong answers and finds mistakes. Free plan has hearts and ads. | PyLabs has no hearts, no ads and free AI hints: say so on `/teachers` and Home. |
| Programiz PRO | "sensAI" AI tutor, visualiser, compiler, AI lab; $136 a year (7-day trial); learner programs shown with names; recursion and DSA paths; certificates. | DSA module (V14). Keep names off the gallery. |
| Brilliant | Landing page splits "I'm a learner" and "I'm a parent or teacher"; executable Python with problems before solutions; "Koji" guidance. | Persona link on Home (V9). |
| Codédex | Gamified Python course with chapters, a paid "club" Intermediate Python course (8 hours), community and builds. | No change: PyLabs keeps everything free. |
| Raspberry Pi Code Classroom | Renamed from Code Editor for Education on 2026-10-26, now with a Blocks editor. Free; add students and teachers, Google sign-in, import from Google Classroom; Python and web editors. | The closest free school rival. PyLabs leads on courses, Labs, marked quizzes and certificates; say so on `/teachers`. |
| Code.org Python Lab | Free browser IDE running real Python, for ages 13 to 18. | Same audience; PyLabs adds the curriculum. |
| CodeHS | Free plan: 100+ courses, editor, classes, assignments and autograders. Pro: AI grading and hints, gradebook, lesson plans, LMS integrations. | PyLabs' free class tools now match CodeHS Free on basics. |
| Exercism | Python track: 146 exercises in 17 concepts, human mentors, free. | Depth benchmark for Labs. |
| Mimo | One source says its Playground supports several files and NumPy, pandas and Matplotlib (not re-checked). | Data lessons wait on the runner spike (V16). |

---

## 8. What PyLabs does best (keep, and say it louder)

1. Everything is free with no ads and no hearts: courses, Labs, AI hints, exams, certificates, classes, Drive.
2. No email is needed for an ID, which suits school students.
3. Server-marked quizzes and exams that cannot be faked from the browser; retakes pay only the improvement.
4. Trace-table tasks, step-through and the exam skills module, which map straight onto IGCSE-style questions.
5. Spaced review of missed questions, free (Codecademy charges for it).
6. Real Python with live `input()` and turtle in a strictly isolated runner.
7. Teacher tools that are free and private: assignments, practice view, summary, CSV, join card, private comments.
8. Privacy choices: short names on boards, opt-out, noindex shared code, admin-approved gallery with no names, no polling.
9. A guide that explains every feature, kept complete by a test.

---

## 9. What is missing or weak, ranked

Effort: S (under a day), M (one to three days), L (a week or more). Server cost: D1 reads and writes and Worker CPU on Workers Free.

| # | Gap | Why it matters | Effort | Server cost | Owner decision | Plan task |
|---|---|---|---|---|---|---|
| 1 | Guest Playground fault | The second Home button fails for every guest | S | none | No (deploy is the owner's) | V0 |
| 2 | Search cannot find features | Learners who look for a feature are told it does not exist | S | none (static index) | No | V1 |
| 3 | No help in context | Help is one page away from every question | S | none | No | V2 |
| 4 | Guide's first layer in technical words; no What's new | Returning learners and the owner miss new work | S | none | No | V3 |
| 5 | Silent sign-in bounce on Review and Files | Guests never learn what these offer | S | none | No | V4 |
| 6 | Flashcards not linked from module, lesson, quiz | Practice tools stay unused | S | none | No | V5 |
| 7 | Flashcard default deck and card kinds | First card can be advanced and unanswerable | S | none | No (count text changes) | V6 |
| 8 | Daily challenge muted; no first-week goals | New learners do not see reasons to return | M | none beyond reads the dashboard already makes, plus at most two indexed existence reads for new accounts | No | V7 |
| 9 | Pages do not say what they can do (AI hints, turtle, embed, free certificate) | Strong features read as absent | S | none | No | V8 |
| 10 | No teacher entry or AI line on Home; Projects in no menu | Teachers and learners miss whole areas | S | none | Yes (R1, R2) | V9, V10 |
| 11 | No announcements | Same as 4 | S | one message row per learner per batch | Yes (R5) | V11 |
| 12 | Guests cannot try a quiz | The site's best proof of quality is behind sign-in | M | one server marking per guest attempt, rate-limited | Yes (R3) | V12 |
| 13 | Same 12 questions on every retake | Retakes test memory, not skill | L | none extra at read time | Yes (R4) | V13 |
| 14 | Missing DSA, testing, `sqlite3`, data topics | Depth gap against every paid rival | L each | none (static content) | Yes (R7) | V14 to V16 |
| 15 | No measure of whether visibility work helps | Changes cannot be judged | S | none (Cloudflare Web Analytics already on) | Owner action | V17 |

---

## 10. Not recommended now

- Public learner profiles, public comments, votes or names in the gallery (minors' privacy; moderation load for one owner).
- Weekly leagues or paid-style loot (seasons are an owner decision already made; XP rewards verified learning only).
- A blocking product tour on first visit (people skip push tours; contextual tips work better, section 5).
- Google Classroom import (outside integration and review; revisit if teachers ask).
- Video lessons (cost, and the site's method is reading plus doing).
- Changing lesson length or layout without a learner test.

---

## 11. Questions for the owner

Each has a recommended answer. A plan task marked with a question waits for its answer. The first review's Q9 (public profiles) stays pending; its recommended answer is still "No".

| R | Question | Recommended answer |
|---|---|---|
| R1 | May Home gain, text only and no restyle: a third hero link "I teach a class" to `/teachers`, and two "What an ID gets you" items (AI hints; flashcards and review)? | Yes. |
| R2 | May the More menu gain "Projects" ("Guided projects to build")? | Yes. Interview questions stay in search and the guide. |
| R3 | May guests answer a lesson quiz in practice mode: marked on the server, answers and explanations shown at the end, nothing saved, no XP, no review card, rate-limited per IP? | Yes, lesson quizzes only; module exams and finals stay signed-in. |
| R4 | Grow each lesson's quiz to 18 questions and have the server draw 12 per attempt (same kind mix), so a retake differs? | Yes, after V14 ships; it is content-heavy. |
| R5 | Announce each batch of new features with one admin message to all learners, at most once a fortnight? | Yes. |
| R6 | Replace each lesson's Google search links with links to PyLabs' own reference, cheat sheets and projects, keeping at most one python.org link? | Yes. |
| R7 | Which new module first: (a) data structures and algorithms, (b) testing and tidy code, (c) `sqlite3` and data? | (a), then (b), then (c) when the runner spike allows NumPy and Matplotlib. |

---

## 12. Guardrails every task keeps

- Learners are school students. No public comments, votes, learner names in galleries, or public profiles.
- Workers Free: 10 ms CPU per request. New pages static where possible; new reads bounded, indexed and only on pages that need them. No polling.
- Authorization (sign-in, class membership, teacher role, link ownership, quotas, assessment) is read on primary every time.
- No progression locks. XP only for verified learning, through `src/lib/xp/ledger.ts`. Guest practice never awards XP or writes review cards.
- Answer keys stay on the server until an attempt is finished, for guests too.
- Migrations are new files after the highest existing number, never edits.
- UI uses the design tokens and type roles only (`docs/DESIGN_SYSTEM.md`, "Rules for agents"). Home, the header and the footer change only with the owner's yes.
- Every new page, feature, limit or button name updates `src/lib/guide/entries.ts` in the same change; numbers come from code through `src/lib/guide/limits.ts`.
- Client components never import `src/lib/routes.ts` or the curriculum; the server page passes hrefs.
- Pages a guest can see must render without a database on the deploying computer, or be skipped by the prerender (V0 guard).
- No em dashes anywhere. No sparkle icons.

---

## 13. Sources (read 2026-12-14)

Competitor sources from the first review (section 11 there) still apply. New in this pass:

- freeCodeCamp learn page, "Try the coding challenge of the day": https://www.freecodecamp.org/learn
- freeCodeCamp, "freeCodeCamp's New Python Certification is Now Live", 2025-12-15: https://www.freecodecamp.org/news/freecodecamps-new-python-certification-is-now-live
- dbotmaker, "freeCodeCamp Review 2026" (module structure, 20-question quiz needing 18): https://dbotmaker.io/review/freecodecamp
- Boot.dev, "16+ Best online coding courses [2026]", 2026-03-14 (quests, chests, leagues, spellbook): https://www.boot.dev/blog/education/best-online-coding-courses-2026
- Boot.dev practice ("training grounds", spaced repetition): https://www.boot.dev/practice
- Codecademy pricing (personalised practice on Plus and Pro; AI Learning Assistant on paid plans): https://www.codecademy.com/pricing
- Sololearn pricing FAQ (PRO and MAX prices, hearts, AI on MAX): https://www.sololearn.com
- Programiz PRO home (sensAI, visualiser, price, paths): https://programiz.pro
- Brilliant, "Learn Python" and "Python for teens": https://brilliant.org/topics/python and https://brilliant.org/resources/coding/interactive-python-for-teens
- Codédex Python and Intermediate Python: https://www.codedex.io/python and https://www.codedex.io/intermediate-python
- Raspberry Pi Foundation, "Reintroducing Code Classroom, now with the Blocks editor", 2026-10-26: https://www.raspberrypi.org/blog/reintroducing-code-classroom-now-with-the-blocks-editor
- Code.org Python Lab: https://code.org/tools/python-lab
- CodeHS free plan and IDE: https://codehs.com and https://codehs.com/ide
- Exercism Python track: https://exercism.org/tracks/python/about
- NN/G on contextual help and "pull revelations", 2023-02-12: https://www.nngroup.com/articles/pop-up-adaptive-help/
- Apple Human Interface Guidelines, Onboarding ("context-specific tips instead of a single onboarding flow"): https://developer.apple.com/design/human-interface-guidelines/onboarding
- React error 441 decoder: https://react.dev/errors/441
