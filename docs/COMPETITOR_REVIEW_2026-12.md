# PyLabs competitor review and feature showcase report

- **Date:** 2026-12-14
- **Written by:** Claude Code (Claude Opus 5.5), research only. No product code changed in this pass.
- **Execution plan:** [docs/superpowers/plans/2026-12-14-feature-showcase-and-competitive-gaps.md](superpowers/plans/2026-12-14-feature-showcase-and-competitive-gaps.md). The plan argues from this report. Read both before you start any task in it.
- **Second pass (current):** every task of the plan above shipped in PRs 125 to 131. Start new roadmap work from [docs/FEATURE_VISIBILITY_REVIEW_2026-12-14.md](FEATURE_VISIBILITY_REVIEW_2026-12-14.md) and its plan.
- **Owner question:** How can PyLabs show its features (classes, public code sharing and the rest) better, how does it compare with competitors on content, lessons, quizzes, flashcards, files and everything else, what is missing, what is best, and what can be better?

---

## 1. The short version

### Five findings

1. **PyLabs already gives away more than most rivals, in one place.** 420 graded Lab tasks, 720 server-marked quiz questions, spaced review, flashcards, step-through, turtle drawing, a 100 MiB Drive, notes, classes and free verified certificates. Each big rival charges for at least two of these: certificates (Codecademy, Boot.dev, Sololearn, W3Schools), class tools (W3Schools Academy, CodeHS, Pickcode), AI help (Boot.dev, CodeHS) or web access (Mimo).
2. **The strongest features are hidden.** A guest who opens `/classes` is sent to sign-in. Classes are not on Home, not in the sign-up benefits list (`src/components/signup-benefits.tsx`), not in `public/llms.txt` and not in the sitemap. Public code links (`/p/[id]`) are noindex (correct for privacy) and are only reachable from Files or the Playground. A visitor or a teacher cannot find out that either feature exists.
3. **The timing is right for teachers.** Trinket, the free browser Python tool many schools used for turtle lessons, shut down on 31 August 2026 and its data is gone. Replit retired Teams for Education in 2024. Teachers are looking for a free browser Python with classes and turtle. PyLabs has all three, for free. The paid alternatives cost real money: Pickcode Pro is $1,000 per teacher per year, W3Schools Academy starts at $49.99 per seat per year, and CodeHS keeps its gradebook and progress dashboards on paid plans.
4. **The class feature is thin next to what teachers expect.** A teacher sees lessons completed and best quiz scores only. There are no assignments, no due dates, no view of Lab practice (the data exists in `user_exercise_records` but `classRoster` does not read it), no "where is my class stuck" summary, no export and no way to comment on a learner's shared code.
5. **Course depth is the main learning gap.** 60 lessons and about 505 minutes of study time (the site's own estimate in `src/content/stats.json`), against Boot.dev's 167 lessons (about 30 hours) and freeCodeCamp's Python certification (578 steps and 5 projects). Topics that school exams test are missing as lessons: standard algorithms (linear search, bubble sort, totalling, counting), validation and test data, 2D lists and pseudocode to Python. The owner teaches IGCSE Computer Science, so this is also the one area where PyLabs can beat every generic rival.

### The order of work (details in the plan)

1. Show what exists: a public `/teachers` page, a guest view of `/classes`, classes and sharing in the sign-up benefits, one-step sharing, a guest call to action on shared programs. No database change.
2. Give teachers what they expect: Lab practice in the class view, a class summary, CSV export, a printable join card, then assignments with due dates.
3. Widen sharing carefully: embedding a shared program on a teacher's own site, and an admin-approved gallery, both only after the owner says yes.
4. Grow practice and content: a daily challenge, a "Python words" flashcard deck, and an exam skills module.
5. Decide on AI hints in production (built and tested on staging, switched off in production).

---

## 2. How this review was done

- **Code.** The feature list comes from the code, not from marketing copy: `src/lib/guide/entries.ts` (every feature, who can use it and where), `src/content/stats.json`, the page routes under `src/app`, migrations `0042`, `0045` and `0046`, `src/db/queries/classes.ts`, `src/components/shell/nav-items.ts`, `src/app/page.tsx`, `src/components/signup-benefits.tsx`, `public/llms.txt` and `wrangler.jsonc`.
- **Web.** Competitor product pages, help centres and 2026 comparison articles, read through web search on 2026-12-14. Every competitor fact in section 4 names its source in section 11. Facts marked "(not re-checked)" come from general knowledge and were not confirmed in this pass.
- **Not done.** No competitor account was created and no paid feature was tried. No learner or teacher was interviewed. No traffic or funnel data was read. Prices and plans change often, so check a source again before quoting it in public copy.
- **Stale copies of PyLabs.** A third-party fetch cache still serves an old PyLabs home page (72 lessons, 1,080 questions, `/lesson/...` addresses). AI answer engines that rely on such caches may quote old numbers. The plan includes asking search engines to re-read the sitemap.

---

## 3. What PyLabs has today

| Area | What exists | Numbers and limits | Source |
|---|---|---|---|
| Courses | Python Foundations (beginner), Practical Python (intermediate), Python in Depth (advanced). Every released course is open from the start. | 3 courses, 18 modules, 60 lessons (9 are projects), about 505 minutes | `content/courses.json`, `src/content/stats.json` |
| Lesson page | Read, Lab and Quiz tabs; editable, runnable examples; common mistakes; summary; tap-a-word glossary; lesson cheat sheet; numbered module outline | 1 lesson exercise each | guide entries `lesson-page`, `glossary-cheatsheet` |
| In-lesson activities | Watch it run (step-through), Guess, Try it, Fix the bug, Inside a line, Picture it, Build it, Robot game, Draw with turtle, Compare | varies by lesson | guide entry `lesson-activities` |
| Offline | Lessons already opened can be read offline; installable as an app | Python does not run offline | guide entry `offline-app` |
| Labs | Seven task kinds (write, complete, fix, predict, trace, refactor, challenge); hint ladder (written hints, arrange the lines, show the next line, show all); guests can check lesson tasks | 420 Lab tasks, 167 exercises (60 lesson exercises, 107 practice Labs); Lab tasks earn 0 XP by design | guide entries `lab`, `lab-help` |
| Error help | "What does this error mean?" explains an error in plain words | rule based, no AI | `src/lib/error-help.ts` |
| AI hints | "Ask AI for a hint" on code tasks, cached, budgeted | on in staging, off in production (`AI_HINTS_ENABLED` in `wrangler.jsonc`); 5 per learner per day | `src/app/actions/ai-hint.ts` |
| Quizzes and exams | Lesson quizzes, module exams, course finals, placement exams; server marked; explanations; retakes pay only the improvement | 720 questions; pass mark 80%; one hour to submit | guide entries in "Quizzes and exams" |
| Flashcards | One deck per module, built from the quiz questions; keyboard controls; "Still learning" feeds review when signed in | 18 decks, 720 cards; round state kept in this browser | `src/app/flashcards/page.tsx`, `src/lib/flashcard-piles.ts` |
| Spaced review | Missed questions return on a schedule | due count shown in the header | guide entry `review` |
| Playground | Real CPython (Pyodide) in an isolated runner origin; `input()`; turtle drawn as SVG; step-through; save to Drive; full view | no account needed to run; a Run sends no request to the app | guide entries `playground`, `step-through` |
| Public code links | Read-only link anyone can open, open a copy, report; never indexed | 20 active links per learner, 20 KB of code each | migration `0042`, `src/lib/public-links.ts` |
| Drive | Upload, rename, download, open in Playground, share with a learner, a class or the admin | 100 MiB per learner, 25 MiB per file, 10 files per batch, 56 file types | guide entry `drive`, `src/lib/storage.ts` |
| Notes | Dock modal on any page; per lesson, module, course or general; share with a class; download | - | guide entry `notes` |
| Look up | Search (`/` or Ctrl+K), Python reference, cheat sheets per module and all on one page, interview questions, projects page | 171 reference entries, 229 cheat sheet rows | guide area "Look things up" |
| Progress | Dashboard, XP ledger, levels, four-month seasons, season and all-time boards (short names, opt out), badges, streak with freezes, daily goal, warm-up | levels at 25 x n x (n+1) XP | `docs/XP_SEASONS_PLAN.md` |
| Certificates | Free; finish every lesson and score 80% on the final; public check page; add to LinkedIn | verify by ID at `/certificate/verify` | guide entries `certificates`, `verify-certificate` |
| Classes | Anyone with an ID can teach; join by an 8-character code; new code; remove a learner; teacher sees lessons completed and best quiz scores; learners and teacher share files, Playground programs and notes with the class | 10 classes taught, 60 learners each, 10 classes joined, 200 shared files and 200 shared notes per class | migrations `0045`, `0046`, `src/db/queries/classes.ts` |
| Account and safety | No email needed; Google sign-in; security questions; signed-in devices; self-service erasure | usernames never shown on boards | guide area "Your account and safety" |
| Help | `/guide` explains every feature step by step; About page; feedback; report unsafe code | - | `src/lib/guide/entries.ts` |

---

## 4. The competitors

Prices and plans are as the sources stated them on or before 2026-12-14.

| Platform | Price model | Python content | Practice and marking | Class tools | Sharing and community | Motivation | Certificate | AI help |
|---|---|---|---|---|---|---|---|---|
| **PyLabs** | Free, no card, no email | 3 courses, 60 lessons, about 8.4 hours | 420 Lab tasks, 720 server-marked questions, spaced review, flashcards | Free classes, progress view, class shares; no assignments | Read-only public links, class shares; no gallery, no embed | XP, levels, seasons, badges, streak freezes | Free, verifiable | Written hints and error help; AI hints off in production |
| freeCodeCamp | Free, non-profit | Python certification (launched 2025-12-15): lessons, workshops, labs, quizzes; 578 steps and 5 projects | Auto-checked steps and labs, then an exam | None found | Forum, public profile (not re-checked) | Progress map (not re-checked) | Free verified certificate after the exam | Not advertised |
| Codecademy (Learn Python 3) | Freemium; full projects and certificate on paid plans (not re-checked) | 14 lessons and 14 projects | Auto-checked exercises, quizzes | Teams plan (paid, not re-checked) | Forums (not re-checked) | Streaks (not re-checked) | Certificate of completion (paid tier) | "AI assistance for guided coding help" listed on the course page |
| Boot.dev (Learn Python for Beginners) | 3 chapters free, membership for the rest | 167 lessons, 15 chapters, about 30 hours | Auto-checked lessons, quizzes | None found | Discord (not re-checked) | XP, streaks, quests | With membership | "Boots" AI helper inside exercises |
| Sololearn | Free tier and Pro | Introduction to Python and more | Exercises and code challenges (not re-checked) | None found | Code Playground with public programs, votes and comments; Q&A | XP, streaks, leagues (not re-checked) | Pro (not re-checked) | "Kodie" AI teacher |
| Mimo | Free on phones; web needs the Max plan | Python path | Exercises | None found | - | Streaks, leagues (not re-checked) | Paid plans | Not checked |
| Programiz | Free tutorials and online compiler; app at $2.49 a month removes ads and run limits; PRO courses paid | Python course; DSA with Python; recursion | Challenges in PRO | None found | Online compiler (sharing not re-checked) | - | PRO certificates | Not checked |
| W3Schools | Free tutorials; Academy from $49.99 per seat per year | Python tutorial, exercises, quiz | Exercises; pathway exam of 40 questions in 60 minutes, pass mark 75% | Academy: assign activities, track student progress (paid) | Spaces (hosted projects) | Streak, league | Paid exam and certificate | Not checked |
| Exercism | Free forever, not-for-profit | Python track; 8,953 exercises across 85 languages | Automated analysis plus human mentoring | None | Community solutions, forum, Discord | Badges, reputation (not re-checked) | None | Not advertised |
| CodeHS | Free teacher plan; paid school and district licences | 100+ CS courses | Free: automatic code submission. Paid: gradebook, AI grading | Free: sections and rosters. Paid: assignment customisation, progress dashboards, Google Classroom | Sandbox to create and share programs | - | - | AI hints on paid plans |
| Pickcode | Free accounts; Pro $1,000 per teacher per year | Teacher-made lessons | Teacher tools in Pro | Pro: rostering, assignments with due dates, live progress, code history, copy-paste lock | Share by link or embed (teacher can turn off) | - | - | - |
| Raspberry Pi Code Editor and Code Classroom | Free | Projects | - | Free class management | - | - | - | - (libraries: turtle, p5, NumPy, Matplotlib; no Tkinter or pygame) |
| DataCamp Classrooms | 6 months of Teams free for verified teachers | Data science Python | Auto-checked | Assignments with due dates; "Incomplete, Complete, Past Due" | - | XP (not re-checked) | - | Not checked |
| University of Helsinki Python MOOC 2026 | Free | 14 parts, two courses | Auto-graded exercises | - | - | - | Yes, plus optional ECTS credits | - |
| Trinket | **Closed 2026-08-31.** Data not recoverable. Recommends Pickcode, Dodona, Kita; an open-source copy runs at Strive | - | - | (was: courses, assignments, feedback, embed, turtle) | - | - | - | - |
| Replit Teams for Education | **Retired in 2024** | - | - | - | - | - | - | - |

---

## 5. Area by area

Verdicts: **Ahead** (better than most free rivals), **On par**, **Behind**, **Missing**.

### 5.1 Content and lessons: Behind on depth, Ahead on interactivity
- **PyLabs:** 60 lessons, about 505 minutes. Every lesson has runnable examples, a Lab, a quiz, a cheat sheet and often a step-through, turtle, robot or fix-the-bug activity. That mix is free here and is paid or absent elsewhere.
- **Rivals:** Boot.dev about 30 hours, freeCodeCamp 578 steps and 5 projects, Helsinki 14 parts.
- **Better:** add lessons where school exams and beginners need them: standard algorithms (linear search, bubble sort, totalling, counting, minimum, maximum, average), validation (range, length, type, presence, format, check digit) and test data (normal, abnormal, extreme, boundary), 2D lists, pseudocode to Python, dataclasses, a first look at testing with `unittest`. Show the study time on every course card so the depth is honest.

### 5.2 Labs and practice: Ahead
- **PyLabs:** 420 tasks of seven kinds (write, complete, fix, predict, trace, refactor, challenge), including trace tables, which almost no free rival has and which IGCSE and GCSE papers test directly. The hint ladder (arrange the lines, then show one line) is gentler than a plain "show solution".
- **Rivals:** freeCodeCamp labs, Boot.dev lessons, Exercism exercises with mentoring.
- **Better:** a daily challenge (one Lab task for everyone each UTC day, no new content needed); point to Labs from the quiz result screen; let teachers see Lab practice (see 5.8).

### 5.3 Quizzes and exams: Ahead
- **PyLabs:** server-marked with hidden keys, one-time finalisation, retakes pay only the improvement, placement exams, free. On par with freeCodeCamp's exam, and free where W3Schools charges.
- **Better:** say "free exams, free certificate" where people choose a course. Nothing structural is missing.

### 5.4 Flashcards and review: Ahead
- **PyLabs:** spaced review of missed questions is rare on free coding sites. Flashcards are built from the 720 quiz questions.
- **Gaps:** the guide calls flashcards "Python words and ideas", but every card is a quiz question; a deck of the glossary words already in the lessons would match that promise. Flashcard round progress stays in one browser.
- **Better:** a "Python words" deck from the lesson glossaries. Leave cross-device flashcard sync out until learners ask (review already syncs).

### 5.5 Playground: On par, Ahead on safety
- **PyLabs:** real CPython, live `input()`, turtle, step-through, no account to run, strict origin isolation.
- **Gaps:** sharing takes two steps (save, then share); no embed on a teacher's own site (this was Trinket's main use in schools); NumPy and Matplotlib wheels are pinned in the runner manifest but learners cannot import them today (needs a spike to confirm).
- **Better:** one-step Share; embed after the owner's yes; a spike on preloading NumPy and Matplotlib from the pinned, self-hosted wheels (never user-chosen URLs).

### 5.6 Sharing public code: Behind on reach, Ahead on safety
- **PyLabs:** read-only links, a report button, never indexed, capped at 20 links and 20 KB. Safe for school-age learners.
- **Rivals:** Sololearn shows public programs with votes and comments; Pickcode and Trinket allowed embedding; W3Schools Spaces hosts projects.
- **Better:** keep it safe (no public comments, no votes). Add what helps without risk: one-step sharing, a guest call to action on `/p/[id]`, embedding (owner decision) and a small admin-approved gallery that shows no learner names (owner decision).

### 5.7 Files and notes: Ahead
- **PyLabs:** a 100 MiB Drive with 56 file types, notes on any page, both shareable with a class. Rivals rarely give a free learner storage.
- **Better:** mention the Drive and notes where teachers read (`/teachers`) and in the sign-up benefits (the benefits list already names the Drive).

### 5.8 Classes: Ahead on price and simplicity, Behind on depth, Missing in public
- **PyLabs:** free for every teacher, no per-seat fee, learners need no email (useful for young students), 60 learners per class, class sharing of files, programs and notes.
- **Gaps against Pickcode Pro, CodeHS paid, W3Schools Academy and DataCamp Classrooms:** no assignments and due dates; Lab practice not in the teacher view; no class summary of weak lessons; no export; no comment on shared code; no join card to print; no public page that explains classes.
- **Better:** in that order, as the plan lays out. Google Classroom sync and co-teachers are out of scope for now: both need new outside integrations or a new role model.

### 5.9 Motivation: On par
- **PyLabs:** XP for verified learning only, levels, seasons, boards with short names and opt-out, badges, streak freezes, daily goal.
- **Rivals:** weekly leagues (Sololearn, Mimo, W3Schools).
- **Better:** an optional class board the teacher turns on (owner decision). Weekly leagues are not recommended: seasons are an owner decision already made.

### 5.10 Certificates: Ahead, under-shown
- **PyLabs:** free, verifiable by ID, LinkedIn button. Codecademy, Boot.dev, Sololearn and W3Schools charge for theirs; freeCodeCamp is the only big free equal.
- **Better:** say "free certificate" on each course page and in the `/teachers` page.

### 5.11 AI help: Behind (a switch, not a build)
- **PyLabs:** AI hints are built, budgeted (5 a day), cached 30 days, described on the privacy page and on in staging. Production has them off.
- **Rivals:** Codecademy, Boot.dev, Sololearn and CodeHS all advertise an AI helper.
- **Better:** owner decision. Recommended: check 20 staging hints by hand, then switch on in production for signed-in learners.

### 5.12 Accessibility, offline and privacy: Ahead
- No email, short names on boards, offline reading, keyboard shortcuts, text size, a plain-words guide. Rivals rarely say as much. Put these in the `/teachers` page, because schools ask about them.

### 5.13 Community: Missing by design
- Public comments and forums are a safeguarding risk for school-age learners and a moderation load for one owner. Recommended: no public community. Use class-only spaces (already there) and teacher comments on shared code (owner decision).

---

## 6. What PyLabs does best (keep, and say it louder)

1. Everything is free, including exams, certificates, class tools and a Drive.
2. No email needed for an ID, which suits school students.
3. Server-marked quizzes and exams that cannot be faked from the browser, with retakes that pay only the improvement.
4. Trace-table tasks and step-through, which map straight onto exam skills.
5. Spaced review of missed questions.
6. Real Python with live `input()` and turtle in a strictly isolated runner.
7. A guide that explains every feature step by step, kept honest by a test.
8. Privacy choices: short names on boards, leaderboard opt-out, noindex shared code, no polling.

---

## 7. What is missing, ranked

Effort: S (under a day), M (one to three days), L (a week or more). Server cost: the D1 and Worker CPU a feature adds on the Workers Free plan.

| # | Gap | Why it matters | Effort | Server cost | Owner decision | Plan task |
|---|---|---|---|---|---|---|
| 1 | No public page that explains classes | Teachers cannot find the feature; Trinket's teachers are looking now | S | none (static page) | Only for naming Trinket (Q2) | T1, T2 |
| 2 | Classes and sharing absent from sign-up benefits, Home and footer | Visitors never learn about them | S | none | Yes, Home rule (Q1) | T3 |
| 3 | Teacher cannot see Lab practice | Labs are most of the practice; teachers judge effort by it | S | one grouped query on a rare page | No | T5 |
| 4 | No class summary or export | Teachers need "who is stuck where" and a file for their own records | M | none beyond the roster read | No | T6 |
| 5 | No assignments or due dates | The first thing every class tool offers | L | one indexed read on class and dashboard pages | No (no locks, no XP) | T8 |
| 6 | Sharing takes two steps; shared pages do not invite guests in | Fewer links shared, fewer visitors converted | S | none | No | T4 |
| 7 | AI hints off in production | Every big rival advertises AI help | S | Workers AI budget, already capped | Yes (Q3) | T17 |
| 8 | Missing exam-skills lessons | School exams test them; no generic rival covers them well | L | none (static content) | Yes (Q7) | T15 |
| 9 | No embed of a shared program | Trinket's main school use; teachers embed in their own pages | M | one public page view per embed load | Yes (Q4) | T11 |
| 10 | No daily challenge | A daily reason to come back, with no new content | S | none (pure function) | No | T13 |
| 11 | No curated gallery of shared programs | Shows what learners can build; inspires | M | one bounded read | Yes (Q5) | T12 |
| 12 | No teacher comment on shared code | Feedback is part of teaching | M | one row per comment | Yes (Q8) | T9 |
| 13 | No class board | Classes like a friendly race | M | one bounded primary read | Yes (Q6) | T10 |
| 14 | "Python words" flashcard deck | Matches what the guide promises | S | none | No | T14 |
| 15 | NumPy and Matplotlib for learners | Data lessons and charts | M (spike first) | none on the app; runner download size | Yes, after the spike | T16 |
| 16 | Printable join card for a class | Teachers put the code on the board or wall | S | none | No | T7 |
| 17 | Free certificate not stated on course pages; flashcards and review only in the More menu | Learners choose courses on value and miss practice tools | S | none | No | T18 |

Not recommended now: public learner profiles (minors' privacy), public comments or votes (moderation load), weekly leagues (seasons already chosen), Google Classroom sync (outside integration and review), video lessons (cost, and the site's method is reading plus doing).

---

## 8. How to show the features better

### 8.1 Classes
1. A public `/teachers` page that answers, in plain words: what a class gives you, how to start in four steps, what learners need (only a username and password, no email), what you see as a teacher, what you never see (anything a learner does not share), the limits (read from code, never typed), that turtle and `input()` work, and a short "Moving from Trinket" section if the owner says yes.
2. A guest who opens `/classes` sees a short explainer with "Sign in to join or make a class" and "How classes work", instead of a silent redirect.
3. The sign-up benefits list names "Join your teacher's class, or run your own" and "Share a program with a link".
4. The footer gets a "For teachers" link (Home rule: owner approval).
5. `public/llms.txt` gets a "For teachers" section and the sitemap lists `/teachers`, so search engines and AI answers can say that PyLabs has free classes.
6. A teacher's class page offers "Print join card": the class name, the code and three steps, sized for a classroom wall.
7. The More menu describes Classes as "Join or run a free class", which says who it is for.

### 8.2 Public code sharing
1. One Share button in the Playground: if the program is not saved, it says "Share saves this program to your Drive first" and does both on one press (still an explicit action, so the no-autosave rule holds).
2. `/p/[id]` shows a guest "Made on PyLabs. Learn Python free" box with links to the first lesson and the Playground.
3. With the owner's yes: an embed view for teachers' own sites, and an admin-approved gallery on the Playground page that shows programs, never learner names.

### 8.3 The free certificate and free exams
1. Each course page says "Free certificate" next to the final exam, and the `/teachers` page says it too.

### 8.4 Practice tools that sit in the More menu
1. The Labs hub ends with "Other ways to practise": Flashcards, Review and the daily challenge, so learners find them without the More menu.

### 8.5 Outside the site (owner actions)
1. Re-submit the sitemap in Google Search Console and Bing Webmaster Tools once `/teachers` is live, so stale copies with old numbers are replaced.
2. Post the `/teachers` page where computing teachers ask about Trinket replacements (teacher forums and groups). Only the owner posts.

---

## 9. Questions for the owner

Each has a recommended answer. A plan task marked with a question waits for its answer.

| Q | Question | Recommended answer |
|---|---|---|
| Q1 | May agents add two items to the sign-up benefits list and a "For teachers" link to the footer? Both are shared with Home, which needs your approval. | Yes. Only text and one link, no restyle. |
| Q2 | May the `/teachers` page name Trinket in a short, factual "Moving from Trinket" section (no logo, no claims about Trinket beyond its own closure notice)? | Yes. |
| Q3 | Switch AI hints on in production, keeping 5 a day per learner? | Yes, after you read 20 hints on staging. |
| Q4 | Allow other websites to embed a shared program (read-only, Run button, "Open on PyLabs" link), on one new route only? | Yes, with a security review of the frame and runner rules first. |
| Q5 | Add a gallery of shared programs that you approve one by one, showing no learner names? | Yes, after T4. |
| Q6 | Let a teacher turn on a class board (season XP, short names, only inside the class, off by default)? | Yes, off by default. |
| Q7 | Add an exam skills module (algorithms, validation and test data, 2D lists, pseudocode to Python)? Into Practical Python, or a fourth course? | Yes, as a module of Practical Python. |
| Q8 | Let a teacher write one private comment on a file or program a learner shared with the class? | Yes, visible only to that teacher and that learner. |
| Q9 | Public learner profiles? | No, not while most learners are school students. |

---

## 10. Guardrails every task keeps

- Learners are school students. No public comments, votes, learner names in galleries, or public profiles. Anything a teacher sees is either their class's progress or something a learner chose to share.
- The site runs on Cloudflare Workers Free (10 ms CPU per request). New pages must be static where possible; new queries are bounded, indexed and run only on the pages that need them. No polling.
- Authorization (class membership, teacher role, link ownership) is read on primary every time (AGENTS.md, "Database consistency").
- Assignments never lock content and never pay XP (AGENTS.md: no progression locks; XP only for verified learning).
- Migrations are new files from `0047`, never edits. Rows that belong to a learner or a class cascade on erasure.
- UI uses the design tokens and type roles only (`docs/DESIGN_SYSTEM.md`, "Rules for agents"). Home, the header and the footer change only with the owner's yes.
- Every new page, feature, limit or button name updates `src/lib/guide/entries.ts` in the same change; numbers come from code through `src/lib/guide/limits.ts`.
- No em dashes anywhere. No sparkle icons.

---

## 11. Sources (read 2026-12-14)

- freeCodeCamp, "freeCodeCamp's New Python Certification is Now Live", 2025-12-15: https://www.freecodecamp.org/news/freecodecamps-new-python-certification-is-now-live
- FruitPunch, "10 Best Apps for Learning Python of 2026", 2026-11-15: https://fruitpunch.ai/best/best-apps-for-learning-python
- Boot.dev, "Learn Python for Beginners": https://www.boot.dev/courses/learn-python-beginners
- Codecademy, "Learn Python 3": https://www.codecademy.com/learn/learn-python-3
- Programiz PRO, Python courses: https://programiz.pro/learn/master-dsa-with-python
- Sololearn, Code Playground: https://www.sololearn.com/en/codes
- Exercism home and community: https://exercism.org/ and https://exercism.org/community
- W3Schools Academy, "Track Student Progress" and "Assign Activities": https://www.w3schools.com/academy/academy_students_progress.php and https://www.w3schools.com/academy/academy_assign_activities.php
- CodeHS, free plan and platform features: https://codehs.com (pricing and features pages)
- DataCamp, "DataCamp Classrooms: Frequently Asked Questions": https://support.datacamp.com/en-us/articles/17599022-datacamp-classrooms-frequently-asked-questions
- Pickcode home and pricing: https://pickcode.io/ and https://pickcode.io/pricing
- Trinket closure notice, 2026-08-31: https://trinket.io/python
- Shuttle Learning, "Trinket has closed: free Python platforms for schools (2026)": https://www.shuttlelearning.com/blog/trinket-alternatives-free-python-platforms-for-schools
- Code.org support, "Viewing student progress": https://support.code.org/hc/en-us/articles/115000693231-Viewing-student-progress
