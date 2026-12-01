# UI review plan, 2026-12-01 (design-taste-frontend, from scratch)

Status: steps 1 to 5 built on 2026-12-01 (owner: "go for step 1-5") on `redesign-claude`. Step 6 (L9 to L12) is not built and waits for the owner. Code colours: Option 1 in light and the last dark palette on the theme's dark, built afterwards (2026-12-01). What was measured afterwards is in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-12-01 UI review plan, steps 1 to 5"; what came out different from the plan is at the end of this file, [Built, and what is different](#built-and-what-is-different).

Reviewed code: the staging code (277aa47, same source as the deployed d182889, staging version 39eeef84).

The earlier plan that was already built, and code colour Option 1, are kept on `backup/ui-plan-built-2026-12-01` (dcee0bb). Items marked **[B]** were at least partly built there and can be brought back; nobody finished checking them. Items marked **[N]** are new in this review.

## What was looked at

- The skill's inspector into `.taste-skill/before`: 97 page views. 31 signed out on http://localhost:3000 (dark, 1440 and 390), and 66 in light at 1440, 768 and 390: signed out, a learner with data, the operator. Those 66 ran on a production build of the same code with a throwaway database, so nothing was written to the development data.
- 204 page views at the owner's size and on a phone: 68 pages in light 1366x610, light 390x844 and dark 1366x610, each with a full-page screenshot and measures of type, colour, contrast, edges, gaps, controls and targets.
- States: a new account and its empty pages, a quiz and an exam taken to the result, real Python output, an error and `input()`, a lesson and a Lab scrolled to the end, menus, dialogs, form errors, an earned certificate, Home scrolled to the end.
- Screenshots and measures: `.taste-skill/before/_screens`. The eight clearest findings in one picture: `.taste-skill/before/_screens/findings.jpg`.
- Not looked at: a valid certificate on the verify page, review with cards due, real phones, Firefox, Safari, screen readers.

## What is already good

- Text contrast: 0 failures on flat grounds, in 204 page views, both themes.
- No page scrolls sideways, none throws an error, 0 of the icons measured sit more than 2 px off their text line.
- Spacing steps: 2,090 of 2,364 gaps (88%) are on the scale. One radius family. One button family.
- The idea (a program read line by line) holds from Home to the footer. Sign in, Home, Recovery, Verify and the earned certificate are the best pages.

So the fault is not the style. It is that each page was placed on its own, that fields and reading text are too faint and small, and that the working pages are built like posters.

## What the inspector says

66 light page views: 466 FAIL, 321 WARN. It judges marketing pages, so read it with care.

- `gradient` and `button-fx` are the flat two-tone fill a button wipes to on hover. Not a fault.
- `few-pictures`, `hairline`, `mono`, `same-structure`, `focal-point`, `icon-cards`, `outlined-box`, `surface-count` object to the ruled, typographic, green design. That design is yours and stays.
- Checked and thrown out: `decorative-control` (the turtle sliders do change the drawing), `reduced-hidden` (the Home section bar, hidden on purpose), `no-nav` (the header had scrolled away).
- The skill caps any page with a FAIL at 6.0. The table shows the score before the cap.

## The three changes that would move the site most

1. **One frame for every page.** Today the side panel of the head starts at 792, 808, 817 or 927 px (919 on Dashboard, where it also ends 8 px past the edge) and its top is anywhere from 32 px above to 207 px below the title. The column beside a rail starts at 13 different places (272 to 598 px). The title stands 39 to 119 px under the bar, the line under it 9 to 23 px under the title. Fix: one 12-column grid with three lines, and one head. (G1 to G9)
2. **Let people see what they type into and read.** Every field and outline button has an edge of 1.28:1 (dark 1.54:1) where WCAG 1.4.11 asks 3:1. 49% of all text is 14 px, 47% is the muted grey, 10% is 13 px or smaller, while DESIGN_SYSTEM.md itself says 14 px is for metadata and 16 px for interface text. (L1 to L8)
3. **Make the task flow calm and true: quiz, exam, result, Lab, playground.** Start is under the fold on all four, the exam promises no timer and refuses after 60 minutes, a hovered answer looks chosen, the result breaks answers apart and leads nowhere, the playground names a wrong line and marks none. (F1 to F14)

```
ROUND 1
Seen in one second: a heavy black or white title on pale or green ground. One answer, so the focal point works.
Idea (one sentence): a program read line by line; the bars, the play mark and the caret carry it from Home to the footer.
Interactive piece: the trace demo on Home, and real Python everywhere. A tool, not a toy.
Layout words by section: hero=statement / courses=stacked sheets / module=list / lesson=column / quiz=form / console=table
Scores, mean of 54 pages and states: design 6.7, usability 6.3, creativity 6.4, content 6.6, overall 6.5 before the cap.
Highest: Sign in 7.9, Home 7.7, Recovery 7.6, Verify 7.6. Lowest: quiz and exam result 5.5, placement 5.7, admin notifications 5.8, docs 5.8.
Caps that bind without the false alarms: unequal margins (25 views), small grey running text, two buttons to one place, next section on the first screen.
```

## F. Faults (wrong, not taste). No change of look

- [x] F1 [N] **Traceback names a line that is not the learner's.** A two-line program that fails on line 2 prints `...<9 lines>...` and `File "your code", line 1` before `line 2`. `cleanTraceback` (`src/lib/python.ts:33`) drops the runtime's frames but not their tail. Same on a six-line program. Seen on localhost:3000 with the local runner.
- [x] F2 [N] The playground never marks the line that failed. Lessons do (`code.tsx:323`); `playground-client.tsx` does not use `errorLine`. The left status says "Finished" while the right says "Finished with errors".
- [x] F3 [B] Exams say "Take your time: there is no timer" (`quiz-runner.tsx:148`); the server refuses after 60 minutes (`assessment.ts:21`, `:96`). Say "Finish within 1 hour" and show "Finish by".
- [x] F4 [N] **Quiz result: answers fall apart.** A two-line answer starts after its label and continues at the left edge ("Correct answer: 1 pear" / "2 plum"). Label on its own line, output in a code block. A right answer prints the same text twice. English answers are set as code.
- [x] F5 [N] **Quiz result has no next step.** Only "Retake quiz for practice". Give it one main action: next lesson after a pass, the lesson or the missed questions after a fail. An exam says "Retake quiz".
- [x] F6 [N] The award is said four times ("+6 XP earned", "Added to your saved XP", "Your result and XP award were saved", the toast), and with 0 XP it says "+0 XP earned" and "XP award were saved".
- [x] F7 [N] **A hovered answer looks chosen.** Hover: grey fill and a dark border. Chosen: 10% green fill and a green border. After Next the pointer rests on an answer and it reads as picked. Hover changes the border only; chosen fills the letter too.
- [x] F8 [N] **Quizzes at 768 px:** "Sign in to take exam" runs 12 px out of all three cards (246 of 235 px). Two columns or stacked buttons under 820 px.
- [x] F9 [N] **Your notes has no way in.** No link to `/notes` anywhere in `src`. Add it to the account menu, the lesson's notes box and the dashboard.
- [x] F10 [N] **A new learner lands on a warning.** After sign-up the page is Account with "No recovery method configured yet" (`auth.ts:182`). Land on the dashboard with "Start your first lesson"; keep the warning as one line. The dashboard says "Welcome back" and "Continue learning" to someone who has done nothing.
- [x] F11 [N] The account menu opens and shuts again when it is pressed within about 30 ms of the pointer arriving and the More menu was used before (2 of 4 tries; 4 of 4 fine from 30 ms). `on-intent.tsx` swaps the trigger between press and click. Small, but the fix is small too.
- [x] F12 [B] Raw backticks print as text in lesson introductions ("Last lesson, `print()` showed one thing"), and in search results. Flashcards draw English as code ("What does this `print`?", "Why would you `set` a seed").
- [x] F13 [B] Copy that contradicts itself: "In progress" at 0 lessons; "In progress 0/1" under "Still ahead"; "Start the module" on a finished module; "4/4 complete" under two unfinished rows; "2 per correct answer XP". Search excerpts repeat the title in lower case and end in "i...".
- [x] F14 [B] Ways to sign up: "Start free", "Create a free ID", "Create a free account", "Create free account", "Create one free", "Create ID to save". One name. Signed out, the same sign-in block four times on a module and six on a Lab, "Sign in to start" 60 times on Quizzes.
- [x] F15 [B] Admin: the learners table is 1,318 px in a 1,031 px frame and notifications 693 in 605, so Edit, Delete and the actions are out of sight at 1366.
- [x] F16 [N] A module ends with two different "next" links: "Next module" in small type at the right and "Next: Cheat sheets" in 64 px. The leaderboard's next is "The courses". The big one must be the real next step, or go.
- [x] F17 [N] Home: white text on moving bars (`Open playground` 2.23:1). The section bar at the foot lies on copy and on line 5 of the code. At 768 px one fixed band covers 95% of the screen.
- [x] F18 [N] Courses: the next sheet slides over the course's own button. At 1366x610 "Open Python Foundations" can be pressed on 8 of 45 scroll steps where it is inside the window.

## G. Grid, alignment, spacing (first of the three)

- [x] G1 [N] One 12-column grid in the page frame (48 to 1,303 px at 1366: gap 32, column 75). Only three inner lines: **370** (beside a 3-column rail), **692** (half), **906** (4-column side panel). Every page picks from these.
- [x] G2 [N] Head panel: starts at 906, always. Its first line of text shares the title's first line. Today: 792 (reference, docs, account, achievements, files, review), 808 (exams), 817 (courses, module, XP, not-found certificate), 919 (dashboard), 927 (lesson, Labs, quizzes, leaderboard); top from -32 to +207 px.
- [x] G3 [N] Content beside a rail: starts at 370. Today 272 lesson, 296 notifications, 304 search, 320 cheat sheet and entry, 336 and 408 reference, 352 docs, 360 Lab, 376 notes, 378 achievements, 392 legal, 488 account, Lab index, quizzes and XP, 598 course.
- [x] G4 [N] Head rhythm, one set: bar to title 40 px (88 with a breadcrumb), line above the title 8, title to lede 16, lede to facts 16, facts to buttons 24. Today bar to title is 39, 62, 63, 71, 79, 87, 111, 115 or 119; the line above 3, 7, 11 or 14; title to lede 9, 11, 15, 17, 19 or 23.
- [x] G5 [B] Right edge: 1,303 on most pages; 1,224 legal; 1,160 account fields; 1,124 quiz and flashcards; 1,311 console and dashboard panel. At 1440 a course holds 73 px left and 128 right.
- [x] G6 [B] Quiz and flashcards stand in a narrow column at 228 px; the exams, the same task, at 48.
- [x] G7 [B] Figures start 16 px inside the heading edge (dashboard, account, XP, review, console). Rail links 16 px inside too.
- [x] G8 [B] Two rules 26 to 40 px apart under the head (cheat sheets, console, leaderboard). One rule or one gap.
- [x] G9 [N] Lesson activities: headings at 290, panels at 315, editors at 335, panel text at 331: four insets for one column. Panels start at the column line; only their padding insets.
- [x] G10 [B] Boxes with one edge: quiz start, review and notes empty states, placement, console empty states. Thick coloured left edges (4 px) on docs, legal, the account warning and all 27 result boxes. A full quiet border, or none.
- [x] G11 [N] "XP by category" stands at the foot of its list, "Season badges" at the top of its own. Headings beside a list sit at its first line.
- [x] G12 [B] Numbers in tables are left-aligned: 60 of 60 learners, 9 of 9 attempts, 13 of 26 leaderboard, 6 of 6 Drive. Right-align, tabular figures.
- [x] G13 [N] Drive: row icons shift when a file has no Run. Fixed slots.

## L. Legibility, type, colour (second of the three)

- [x] L1 [N] **Field and outline-button edges to 3:1.** `--input` is `var(--border)` (`globals.css:167`). Proposed new value, light `#848f84` (3.1:1 on the page, 3.4:1 on white), dark `#5f6d60` (3.1:1). New token value, needs your yes. Rules and card edges stay faint.
- [x] L2 [N] Fields are white in light, so they read as fields. In the Lab they have the page's own colour (1:1): the trace table and the prediction box look empty.
- [x] L3 [N] (2026-12-01, owner: size kept, colour back to the staging grey for every text that had it) Reading text to 16 px ink: descriptions under section titles, list descriptions, lesson introductions, docs, cheat sheets, help text. 14 px muted only for metadata (dates, counts, file sizes). Today 4,124 of 8,461 text runs are 14 px and 3,935 are muted.
- [x] L4 [B] Floor of 13 px, 14 px on a phone. Today 839 runs at 13 px or less: 171 on reference, 72 on learners, 45 on quizzes, 31 on a lesson, 17 on account and dashboard. Footer text is 14 px on a phone (41 views).
- [x] L5 [N] Title sizes by kind of page: work pages (dashboard, account, files, notes, notifications, review, console) 32 to 36 px; content pages (module, lesson, Lab, quiz, reference, leaderboard) 48; Home, Courses, a course 96 and up. Today 48, 64, 102 and 127 with no rule: XP 127, Leaderboard 64, Dashboard 48. The inspector asks 18 to 32 px on a work screen (53 views). A Lab puts a 16 px lede under a 64 px title, a lesson 20 px.
- [x] L6 [N] `h2` per page: 16, 18, 20, 24 and 32 px are all in use as section titles. One per kind: 32 content, 24 work pages. Sizes per page: 9 on a lesson, module, dashboard, 13 on Home; aim for 6.
- [x] L7 [B] Headings in sentence case, as DESIGN_SYSTEM.md already says: "Spaced Memory Review", "Interactive Flashcards", "All Notifications", "Ways Back In", "Active Logins & Sessions", "SMS Phone Recovery", "Course Certificate", "Delete Account", docs and legal headings.
- [x] L8 [B] Line length: privacy and terms 119 characters, docs 112. Stop at 75.
- [ ] L9 [N] A lesson uses five tinted grounds (32 grey-green, 22 white, 7 green, 7 red, 4 amber). Red means an error, but misconceptions and "Spot the bug" are lesson material: use amber. Code on white or one ground, not on grey-green inside green.
- [ ] L10 [N] One main button per screen. A lesson has 8 green Next and 15 green Run. Run stays green; the steppers' Next becomes outline. Feedback's solid red Delete becomes outline.
- [ ] L11 [N] Course colours (green, amber, blue) fill three cards at once on Quizzes (19% of the first screen). Keep the colour on the course page and Home; on Quizzes use one 4 px top rule as the dashboard does.
- [ ] L12 [N] Dark theme: the first screen of Home, Courses, a course, Sign in and Dashboard is a wall of `#c6f19d`, the brightest thing in the product. Option: a deep green field in dark (`#1f4a10`, white text). Changes your look, so it is a question, not a fault.
- [x] L13 [N] The "Running" and "Waiting" states are white on pale green. They carry information, so they need contrast.
- [x] L14 [B] Code: no colour in quiz answers, order, match, predict and flashcards. Comments are slanted by the browser because no italic is loaded. Code colour Option 1 is on the backup branch, not in this tree.

## V. One view at 1366x610

- [x] V1 [B] Footer: 854 or 1,083 px (phone 1,033 to 1,243), up to 1.8 screens. A compact one (about 150 px) everywhere but Home, Courses and a course.
- [x] V2 [B] Courses: three course rows on the first screen. Today the first button is at 869 px.
- [x] V3 [B] Quiz 654, module exam 630, final 662, placement 708 px to Start. One line of facts instead of three, and no list of question kinds.
- [x] V4 [N] Quiz in progress: the head, the lede and the kinds stay above every question. Collapse them to one line; program beside answers from `lg`.
- [x] V5 [N] Quiz result: score, next step and the missed questions first; right answers folded. 4,741 px today.
- [x] V6 [B] Leaderboard: 330 px before the first name, 1.5 of 13 places visible, ranks 1 to 3 twice.
- [x] V7 [B] Module: signed out, no "To finish this module" with four dashes; lesson rows on one line each.
- [x] V8 [B] Near misses: playground 18 px, sign-up 33, recovery 45, not found 29, certificate steps 91.
- [x] V9 [N] Dashboard: "Active Logins & Sessions" belongs to Account, where it already is. Account is 6.9 screens: fields in two columns.
- [x] V10 [B] Notifications: about 170 px a row for two short lines. Cheat sheets and reference: one line per entry.

## P. Phone and tablet

- [x] P1 [B] 768: quiz filters, lesson index and the dashboard's Review button past the edge. 390: Lab and quiz filters, leaderboard tabs, XP history, Drive, console tables. Wrap, drop a column, or shade the cut edge.
- [x] P2 [B] 390: nine code lines of the first lesson run up to 182 px past the editor, a reference example 140 px.
- [x] P3 [N] 44 px targets missed: 84 on admin learners (36 wide), 17 in Drive (40), 12 in the Lab trace table (40 high), the playground's size buttons (28 wide).
- [x] P4 [N] Admin feedback: the name touches the handle ("Maria Garcia@uiaudit"). A wrapped breadcrumb starts with "/". Flashcards: Next drops to a second row.
- [x] P5 [N] 390: cheat sheets hold 16 px left and 59 right; verify 41, certificate 41, search 39.

## Order

| Step | What | Changes the look? | Size |
|---|---|---|---|
| 1 | F1 to F18 | no | 18 small fixes |
| 2 | L1 to L4, L13, L14 | a little (fields and text get stronger) | tokens and shared parts |
| 3 | G1 to G13, L5 to L8 | yes: every page lines up | page frame, head, rail |
| 4 | V1 to V10 | yes: working pages get shorter | page by page |
| 5 | P1 to P5 | no | tables and rows |
| 6 | L9 to L12 | yes, your decision | colour |

## Decisions only you can make

1. Which steps to build (1 to 5 recommended; step 6 after you have seen 3).
2. L1: the new field edge colours.
3. Code colour: decided 2026-12-01, Option 1 in light, the last dark palette on the theme's own dark. Built.
4. L12: dark green fields in the dark theme, or keep the lime.
5. Start from the backup branch (faster, unchecked) or build from this clean tree (slower, each item checked). Recommended: this clean tree, taking [B] items over one at a time.

## Every page and state

Score is design 40%, usability 30%, creativity 20%, content 10%, before the cap. Out and In are FAIL/WARN signed out and signed in, without `gradient` and `button-fx`. "seen" means it was judged from screenshots only.

| Page | One second | Out | In | D · U · C · T | Score | First thing to fix |
|---|---|---|---|---|---|---|
| `/` | a green field of moving bars | 19/17 | 16/13 | 8 · 6.5 · 8.5 · 8 | **7.7** | white text on the bars (`Open playground` 2.23:1); the section bar lies on copy |
| `/courses` | "Choose a course" | 9/10 | 10/11 | 7 · 5 · 7.5 · 7.5 | **6.6** | no course and no button on the first screen (first at 869 px); sheets cover their own button |
| `/course/[id] (2 seen)` | the course name | 13/9 | 12/7 | 7.5 · 7.5 · 7.5 · 7 | **7.5** | 73 px left, 128 px right at 1440; 496 px of nothing at 768 |
| `/module/basics` | the module name | 13/8 | 15/6 | 6.5 · 5.5 · 6.5 · 6 | **6.2** | two different "next" links; signed out, four sign-in blocks; four "-" values |
| `/lesson/first-program` | the lesson name | 20/10 | 21/11 | 7 · 6.5 · 7.5 · 7 | **7.0** | 8 green Next and 15 green Run buttons compete; raw backticks; code cut on a phone |
| `/lesson/for-loop` | the lesson name | 20/8 | 21/8 | 7 · 6 · 7.5 · 7 | **6.8** | "What you will learn" hangs 74 px under the title; code runs 112 px out of its box |
| `/lab` | "Learn Python by writing Python" | 8/6 | 10/5 | 6.5 · 6.5 · 6.5 · 7 | **6.5** | 4 of 8 screens under 20% filled; wide hole between name and tasks |
| `/lab/for-loop` | the Lab name | 1/7 | 1/5 | 6.5 · 5 · 6.5 · 6.5 | **6.0** | fields that cannot be seen (1.28:1); first action at 1,011 px; same tip six times |
| `/lab/module/basics` | the Lab name | 10/2 | seen | 6.5 · 6 · 6 · 6.5 | **6.3** | 64 px title over a 16 px lede; sign-in panel cut by the fold |
| `/quizzes` | three coloured cards | 2/6 | 2/6 | 7 · 5.5 · 7 · 6.5 | **6.5** | 768 px: buttons run 12 px out of the cards; "Sign in to start" 60 times |
| `/quiz/[id] start` | the quiz name | 1/2 | 1/2 | 6.5 · 5 · 6 · 6 | **5.9** | Start at 654 px; the same facts three times; narrow page of its own |
| `quiz in progress` | the question | - | seen | 6.5 · 5.5 · 6.5 · 6.5 | **6.2** | hover looks like selected; Next off screen; code has no colour |
| `quiz and exam result` | 3 / 12 correct | - | seen | 5.5 · 5 · 6 · 5.5 | **5.5** | answers break across their label; no next step; 4,741 px of red and green boxes |
| `/exam/module/[id]` | the module name | 1/2 | 1/1 | 6.5 · 5 · 6 · 5.5 | **5.8** | Start at 630 px; "no timer" but refused after 60 minutes; says "Start quiz" |
| `/exam/final/[id]` | "Final exam" | 1/2 | 1/1 | 6.5 · 5 · 6 · 5.5 | **5.8** | Start at 662 px; same false "no timer" |
| `/exam/placement/[id]` | "Placement exam" | - | 1/1 | 6 · 5 · 6 · 6 | **5.7** | Start at 708 px; two one-edged boxes before it |
| `/playground` | the editor | 2/2 | 2/2 | 7.5 · 6.5 · 6.5 · 6.5 | **6.9** | error names a wrong line and marks none; four status lines; bottom line cut |
| `/cheatsheets` | the title | 9/5 | - | 6.5 · 7 · 6 · 6 | **6.5** | each title said twice; second rule 40 px under the head |
| `/cheatsheet/[id]` | the title | 8/5 | - | 6.5 · 6.5 · 6 · 7 | **6.5** | 14 px body; 505 px code boxes for 20 characters; index scrolls away |
| `/reference` | the title | 13/8 | - | 6.5 · 6.5 · 6 · 6.5 | **6.4** | 171 text blocks under 13 px; "Browse by group" ends 360 px early |
| `/reference/builtin` | the list | 10/4 | - | 6.5 · 7 · 6 · 6.5 | **6.6** | three of six screens under 20% filled |
| `/reference/builtin/abs` | the name | 12/7 | - | 7 · 7.5 · 6.5 · 7.5 | **7.1** | example code runs 140 px out of its box on a phone |
| `/docs` | the title | 12/7 | - | 6 · 6 · 5.5 · 5 | **5.8** | 114 small labels; 112 characters a line; 14 px grey paragraphs |
| `/leaderboard` | the leader's name | 1/5 | 2/4 | 7 · 6 · 7.5 · 7 | **6.8** | 1.5 of 13 places visible; ranks 1 to 3 printed twice; numbers left-aligned |
| `/search` | the search field | 1/4 | - | 7 · 7.5 · 6 · 6.5 | **6.9** | excerpts repeat the title in lower case and end in "i..." |
| `/signin` | the green panel | 0/5 | - | 8 · 8 · 7.5 · 8 | **7.9** | field edges 1.28:1 |
| `/signup` | the form | 1/4 | - | 7.5 · 6.5 · 7 · 7.5 | **7.1** | Create button 33 px under the fold; lands on a warning |
| `/forgot` | the green panel | 0/4 | - | 7.5 · 8 · 7 · 8 | **7.6** | 45 px too tall for one view |
| `/certificate/verify` | the green panel | 1/3 | - | 7.5 · 8 · 7 · 7.5 | **7.6** | 362 px empty band in the panel |
| `/certificate/verify/[unknown]` | "Certificate is not valid" | 0/2 | - | 6 · 6.5 · 5.5 · 6.5 | **6.1** | the reason stands 202 px below the title, at 857 px |
| `/privacy` | the title | 11/9 | - | 6 · 6 · 5.5 · 6 | **5.9** | 119 characters a line; content stops at 1,223 of 1,303; 4 px green edges |
| `/terms` | the title | 9/7 | - | 6 · 6 · 5.5 · 6 | **5.9** | 119 characters a line; content stops at 1,224 |
| `not found` | "That page is not here" | 9/5 | - | 7.5 · 6 · 8 · 8 | **7.2** | both buttons cut by the fold (591 to 639 px) |
| `/dashboard` | the green panel | - | 2/6 | 7 · 6 · 7 · 6.5 | **6.7** | "Welcome back" to a new learner; panel ends 8 px past the edge; sessions repeat Account |
| `/account` | the warning | - | 2/4 | 6.5 · 6 · 6 · 7 | **6.3** | fields stop at 1,160 of 1,303; 36, 40 and 44 px controls; 6.9 screens |
| `/achievements` | 7/20 | - | 1/5 | 7 · 7 · 7 · 6.5 | **7.0** | "In progress 0/1" under "Still ahead" |
| `/xp` | "Level 2" at 127 px | - | 2/5 | 6 · 6.5 · 6.5 · 6 | **6.2** | 215 three times on one screen; "XP by category" under its own list |
| `/certificate` | three cards | - | 0/3 | 7 · 6.5 · 7 · 6.5 | **6.8** | "In progress" at 0 lessons |
| `/certificate/[id] not earned` | "Keep going" | - | 1/3 | 6.5 · 6.5 · 6 · 6.5 | **6.4** | the two checks are listed twice; thick left edge; buttons cut |
| `/certificate/[id] earned` | the certificate | - | seen | 7.5 · 7.5 · 7.5 · 7.5 | **7.5** | none that matters |
| `/notes` | the title | - | 0/6 | 6.5 · 5 · 6 · 7 | **6.0** | no link to this page anywhere in the site |
| `/files` | the table | - | 2/3 | 6.5 · 6 · 6 · 6.5 | **6.3** | row icons do not line up; date 11 px under a bold time |
| `/review` | "0" | - | 1/2 | 6.5 · 6.5 · 6 · 6 | **6.3** | the same sentence twice; one-edged empty box |
| `/flashcards` | the card | - | 1/3 | 6.5 · 5.5 · 6.5 · 5.5 | **6.1** | "What does this `print`?"; code has no colour; Next under the fold |
| `/notifications` | the title | - | 1/4 | 6.5 · 6 · 6 · 6.5 | **6.3** | two of four visible; 170 px a row |
| `/admin` | eight figures | - | 1/1 | 6 · 6.5 · 5.5 · 6 | **6.1** | 6 + 2 figures; 74.5 without %; 48 px title on a work screen |
| `/admin/learners` | the table | - | 2/3 | 6.5 · 5 · 5.5 · 6.5 | **5.8** | Edit and Delete past the edge (1,318 of 1,031 px); 60 of 60 numbers left-aligned |
| `/admin/users/[id]` | figures | - | 2/1 | 6.5 · 6 · 5.5 · 6.5 | **6.2** | 3,704 px with the right half empty for most of it |
| `/admin/feedback` | two red buttons | - | 1/4 | 6 · 6 · 5.5 · 7 | **6.0** | solid red Delete on every row |
| `/admin/files` | figures | - | 1/1 | 6.5 · 7 · 5.5 · 6.5 | **6.5** | two rules 40 px apart |
| `/admin/notifications` | the form | - | 2/1 | 6 · 5.5 · 5.5 · 6.5 | **5.8** | table 693 px in 605; Type and Title cut |
| `/admin/recovery` | the request | - | 1/2 | 6.5 · 7 · 5.5 · 7 | **6.5** | 36, 40 and 44 px controls in one form |
| `/admin/reports` | figures | - | 1/2 | 6.5 · 7 · 5.5 · 6.5 | **6.5** | two rules under the head |
| `/admin/activity` | the table | - | 2/2 | 6.5 · 7 · 5.5 · 6.5 | **6.5** | 32% of the first screen is one empty block |

## Built, and what is different

- **L1.** The proposed edges reached 3:1 on the page but not on every ground (`#848f84` is 2.84:1 on the grey ground, `#5f6d60` 2.98:1 in a dark field). Built: `#7f8a7f` in light, `#657366` in dark, at least 3.03:1 on page, grey ground, field and card. `tests/accessibility-tokens.test.ts` holds it.
- **F8, F14.** A row on Quizzes is one link to its quiz, signed in or out; the page there asks to sign in, once. "Sign in to start" is gone from the list.
- **F10.** Sign-up lands on the dashboard (action and page). Account keeps its own notice.
- **F16, V1.** The big next-page band and the full footer stay on Home, Courses and a course only.
- **F17.** The hero holds still from 1024 px up only. The two scenes the owner asked for (the pinned story, write-run-fix) are still pinned at 768: they are meant to fill the screen. The section bar now comes only when the reader turns back up, so it lies on nothing while reading on.
- **F18.** Each course sheet rests for a third of a screen before the next one comes and its button stands in its upper half. A sheet that has been covered is still under the next one; that is the scene.
- **V2.** The three courses are rows above the sheets, with the display title on one line.
- **V5.** A result shows the answer given beside the right one, the missed questions first and the right ones folded. Nine misses still take four screens.
- **G1.** The console keeps its own sidebar edge (280 px); everything else stands on 48, 370, 692 or 906.
- **L4.** Code stays 13 px on a phone so a line fits (P2); everything else that is read is 14 px there.
- **Left as it is.** Sideways scroll inside its own frame, with a shade on the cut edge: long code lines on a phone, the print() anatomy strip, the learners table under 1280 px, three small console tables on a phone.
