# UI review plan, 2026-11-30 (design-taste-frontend)

Status: proposed. Nothing here is built. The only code changed in this session is the code colour (Option 1, at the end).

Code reviewed: the staging code (d182889) plus code colour Option 1. The 119 changed files of the earlier UI audit are set aside on `backup/ui-audit-2026-11-30` (da19160). Items marked **[B]** exist there and can be brought back one at a time. Items marked **[N]** are new: that audit did not list them.

## What was looked at

- The skill's inspector (`inspect.mjs`), into `.taste-skill/before`: 31 signed-out pages on http://localhost:3000 (default theme, dark, 1440 and 390), and 66 page views in light at 1440, 768 and 390. The light views are signed out, a learner with data and the operator, on a production build of the same tree with a throwaway database (port 3310), so nothing was written to the development database.
- Screenshots and layout measures of 67 page views: light at 1366x610 and 390x844, dark at 1366x610. Plus a quiz in progress, flashcards, the menus, a whole lesson and Home while scrolling.
- Not looked at: program output (the runner was not started), an issued certificate, quiz and exam results, review with cards due, real phones. The search result colour and the marked-line tints were changed after the captures and only checked on port 3000.
- No page scrolls sideways at 1366 or 390, and none throws a page error.

## What the inspector says

66 light page views: 471 FAIL, 322 WARN. Read with care: it judges marketing pages.

- 107 of the FAILs are `gradient` and `button-fx`. They are the flat two-tone fill a button wipes to on hover, not a visible gradient. Not a fault.
- `few-pictures`, `hairline`, `mono`, `wordy-page`, `hero-not-alone`, `focal-point`, `same-structure`, `surface-count`, `icon-cards` and `outlined-box` object to the ruled, typographic, green design itself. That design is yours and stays.
- The skill caps any page with a FAIL at 6.0. That would give every page 6.0, so the table shows the score before the cap.
- What is left is below.

## The three changes that would move the site most

1. **Let the first screen hold the thing people came for, on the working pages only.** Footer 1,083 px on most pages and 854 px on the rest, up to 1.8 screens. At 1366x610 there is no course on Courses, one lesson of four on a module, 1.5 places of 13 on the leaderboard, and no Start button on any quiz or exam (654 to 756 px). Keep the big heads, the green panels and the wordmark on Home, Courses and a course. (V1 to V9)
2. **Make the quiz, exam and Lab flow calm and true.** The exam promises no timer and refuses after 60 minutes; questions show their code without colour; signed out, the same sign-in block repeats four to six times. (F1 to F8, C2)
3. **One frame.** Right edges 1,124, 1,224, 1,303 and 1,311; titles 48, 64 and 127 px in one family; figures 16 px inside the edge; tables that run past the screen. (A1 to A9)

```
ROUND 1
Seen in one second: a heavy black or white title on pale or green ground. One answer, so the focal point works.
Idea (one sentence): a program read line by line; the bars, the play mark and the caret carry it from Home to the footer.
Layout words: hero=statement / courses=stacked sheets / module=list / lesson=column / quiz=form / console=table
Scores, mean of 51 pages: 6.6 before the cap. Highest: Sign in, Home, Recovery. Lowest: exams, Admin feedback, Admin notifications, quiz, docs.
Caps that bind without the false alarms: next section on the first screen, unequal margins, text under another element.
```

## F. Faults (wrong, not taste). No change of look

- [ ] F1 [B] Exams say "Take your time: there is no timer" (`quiz-runner.tsx:148`); the server refuses an attempt after 60 minutes (`assessment.ts:21`, `:96`). Say "Finish within 1 hour", and "Finish by" with the time while it runs.
- [ ] F2 [N] Raw backticks print as text in 26 introductions of 19 lessons ("Last lesson, `print()` showed one thing"). The text needs `inlineCode`, which the rest of the lesson uses.
- [ ] F3 [B] Flashcards draw English as code ("Choose `all` that apply"); quiz prompts leave `range(1, 5)` plain. One renderer for both.
- [ ] F4 [B] Exams say "Start quiz" and "Retake quiz" (`quiz-runner.tsx:167`). A finished module says "Start the module". A course with 0 lessons says "In progress". XP says "2 per correct answer XP".
- [ ] F5 [B] Sign-up is named five ways: "Start free", "Create a free ID", "Create free account", "Create one free", "Create ID to save".
- [ ] F6 [B] Admin: the notifications table runs to 1,406 px and the learners table to 1,598 px on a 1,366 px screen, so Edit, Delete and the actions are out of sight.
- [ ] F7 [B] Ranks 1 to 3 are printed twice. Drive row actions do not line up. Lesson worked examples are 112 px too narrow for their own line. "XP by category" hangs under its list.
- [ ] F8 [N] Search excerpts start in lower case with the title repeated ("lists & indexing operations keep...") and end in "i...". Start at the sentence, cut at a word.
- [ ] F9 [N] Home: white text on moving bars. `Open playground` falls to 2.23:1 and "Each line is a lesson" to 2.97:1. Keep the bars out from under the words.
- [ ] F10 [N] Home: the section bar at the foot lies on the copy under it ("Your progress, quiz ma..."). Give the sections room for it. At 768 px one fixed band covers 95% of the screen.
- [ ] F11 [N] Courses at 1440x900: the next sheet slides over the first one's button ("Open Python Foundations", covered in all 3 frames it was seen in).
- [ ] F12 [B] Phone: the admin feedback name touches the handle; a wrapped breadcrumb starts with "/"; Next card drops to a second row.

## C. Code

- [x] C1 Option 1 (done, see the end).
- [ ] C2 [N] Code in quiz questions and flashcards has no colour at all (`quiz-answer.tsx:18`, order, match and predict). It is the code learners stare at longest.
- [ ] C3 [N] Comments are set in italic but no JetBrains Mono italic is loaded, so the browser slants the upright letters. Load the italic, or set comments upright.
- [ ] C4 [N] The editor's error line is 16% red, where numbers drop to about 4.0:1. Lighter tint.
- [ ] C5 [B] Code starts 4 px from the gutter rule; `CodeWindow` uses 12.

## V. One view at 1366x610

- [ ] V1 [B] Footer 1,083 or 854 px: a compact one (about 150 px) everywhere but Home, Courses and a course.
- [ ] V2 [B] Courses: no course on the first screen (first button 869 to 917 px).
- [ ] V3 [B] Dashboard: the green panel is cut at 610 px; daily goal, review and weak areas start on the second screen.
- [ ] V4 [B] Quiz, module exam, final, placement: Start at 654, 630, 662 and 708 px. One line of facts instead of three.
- [ ] V5 [B] Quiz in progress: at 1366x610 the head, a long program and four answers push Next off the screen. Program beside answers from `lg`.
- [ ] V6 [B] Leaderboard: head and season 330 px before the first name.
- [ ] V7 [B] Module: four lessons in two-line rows. Signed out, module and Lab: one sign-in prompt, tasks as a list.
- [ ] V8 [B] Misses by little: playground 18 px, sign-up 33, recovery 45, course certificate 91, certificates 123, Start on a quiz 92, module exam 68, final 92, placement 146, not found 29 (its buttons are cut).
- [ ] V9 [B] Notifications two of four; notes 34% empty first screen; cheat sheets say each title twice.

## A. Alignment and spacing

- [ ] A1 [B] Figures start 16 px inside the heading edge (64 against 48, 296 against 280 in the console).
- [ ] A2 [B] Right edges: 1,303 on most pages, 1,224 legal, 1,311 console, 1,124 quiz and flashcards. At 1440 docs has 79 px, privacy 105 px and terms 92 px more margin on the right than on the left.
- [ ] A3 [B] Two rules 32 to 41 px apart under the head on cheat sheets and the console's feedback, files and reports. The head rule is green on some pages, grey or missing on others.
- [ ] A4 [N] Quiz and flashcards stand in a narrow column at 228 px; the exams, the same task, stand at 48 px.
- [ ] A5 [N] Numbers in tables are left-aligned: 56 of 56 in learners, 9 of 9 in quiz attempts, 13 of 26 on the leaderboard, 6 of 6 in Drive. Right-align, tabular figures.
- [ ] A6 [B] Lesson "Common questions" is about 380 px narrower than the rest. Certificate not found: the message floats at 855 px.
- [ ] A7 [N] Empty ground: built-in list 3 of 6 screens under 20% filled, Lab index 3 to 4 of 8, reference 3 of 6, course 2 of 5. Short names and short values with a wide hole between. Tighter rows or two columns.
- [ ] A8 [N] Boxes with one edge only (a hairline on the left): quiz start, review, placement notice, admin empty states. They read as broken cards. A full surface, or none.
- [ ] A9 [N] Thick coloured left edge on the account warning, the certificate step and lesson block quotes (`globals.css:654`; the quote is fixed on the backup branch). Full border or a tint.

## T. Type and controls

- [ ] T1 [B] `h1` is 48, 64 or 127 px inside one family: XP 127; leaderboard, quizzes, Lab index, module 64; the rest 48.
- [ ] T2 [B] Control heights 36, 40 and 44 px in one form (account, admin notifications, recovery).
- [ ] T3 [N] Text under 13 px: 154 blocks on reference, 12 on a module, 5 on privacy, 4 on terms. Floor 13 px, 14 for anything a learner reads. Cheat sheet bodies are 14 px.
- [ ] T4 [N] Line length: privacy and terms 119 characters, docs 112. Stop at about 75.
- [ ] T5 [B] Title Case headings ("Spaced Memory Review", "Interactive Flashcards", "What an ID Gets You", docs and legal). Sentence case.
- [ ] T6 [B] Docs: decorative tags and grey for whole paragraphs. Admin: solid red Delete on every row.
- [ ] T7 [N] Section titles that fall out of step: "Not sure where to start?" 32 beside 64; "Your notes" 18 beside 32; Home at 768, 28 beside 47. Ten to thirteen sizes on Home, course, lesson, module and docs.

## P. Phone and tablet

- [ ] P1 [N] 768: lesson index cut ("Misconceptions", "Notes", "Takeaways" past the edge), quiz filters and the dashboard table's Review button off screen. Wrap, or fade with a cue.
- [ ] P2 [N] 390: Lab filters and the leaderboard tabs run past the edge with no sign that they scroll; XP history and Drive hide their last columns.
- [ ] P3 [N] 390: nine code lines of the first lesson are cut, up to 182 px past the editor. Smaller code or a scroll cue.
- [ ] P4 [N] 390: cheat sheets hold 16 px left and 59 px right, not found 16 and 55, reference 16 and 36.

## Every page

Score is design 40%, usability 30%, creativity 20%, content 10%, before the cap. FAIL/WARN leaves out `gradient` and `button-fx`. The third column is signed out, the fourth signed in (operator for the console).

| Page | One second | Signed out | Signed in | D · U · C · T | Score | First thing to fix |
|---|---|---|---|---|---|---|
| `/` | a field of moving bars | 21/17 | 18/13 | 8 · 6.5 · 8.5 · 8 | **7.7** | white text on moving bars (`Open playground` 2.23:1, the hint 2.97:1); the section bar lies on copy |
| `/courses` | "Choose a course" | 9/10 | 10/11 | 7 · 5.5 · 7.5 · 7.5 | **6.7** | no course and no button on the first screen: first button at 869 px |
| `/course/python-foundations-v1` | the course name | 13/9 | 12/7 | 7.5 · 7.5 · 7.5 · 7 | **7.5** | module rows hold 73 px left and 128 px right at 1440; 10 type sizes |
| `/module/basics` | the module name | 13/8 | 15/6 | 7 · 5.5 · 6.5 · 6.5 | **6.4** | one of four lessons visible; signed out, the same sign-in block four times; "Start the module" when finished |
| `/lesson/first-program` | the lesson name | 20/10 | 21/11 | 7 · 6.5 · 7.5 · 7 | **7.0** | raw backticks in introductions; first control at 1,267 px; nine code lines cut on a phone |
| `/lesson/for-loop` | the lesson name | 21/8 | 22/8 | 7 · 6 · 7.5 · 7 | **6.8** | worked example 112 px too narrow for its own line; sections over one screen |
| `/lab` | "Learn Python by writing Python" | 8/6 | 10/5 | 7 · 6.5 · 6.5 · 7 | **6.8** | 5,657 px of rows; 3 to 4 of 8 screens under 20% filled at 1440 |
| `/lab/for-loop` | the Lab name | 1/7 | 1/5 | 6.5 · 5.5 · 6.5 · 6.5 | **6.2** | first filled button at 1,011 px signed in; signed out, the same sign-in block six times |
| `/lab/module/basics` | the Lab name | 10/2 | - | 6.5 · 6.5 · 6 · 6.5 | **6.4** | the sign-in panel is cut by the fold |
| `/quizzes` | three coloured final exams | 2/6 | 2/6 | 7.5 · 6.5 · 7 · 6.5 | **7.0** | lesson quizzes start at 560 px; "0/60" and "Best final exam -" shown to a guest |
| `/quiz/first-program` | the quiz name | 1/2 | 1/2 | 6.5 · 5 · 6 · 6 | **5.9** | Start at 654 px; facts said two and three times; code in questions has no colour |
| `/exam/module/basics` | the module name | 1/2 | 1/1 | 6.5 · 5 · 6 · 5.5 | **5.8** | Start at 630 px; "no timer" while the server refuses after 60 minutes; says "Start quiz" |
| `/exam/final/python-foundations-v1` | "Final exam" | 1/2 | 1/1 | 6.5 · 5 · 6 · 5.5 | **5.8** | Start at 662 px; same false "no timer" |
| `/exam/placement/python-foundations-v1` | "Placement exam" | - | 1/1 | 6 · 5 · 6 · 6 | **5.7** | Start at 708 px; two notice blocks before it |
| `/playground` | the editor | 2/2 | 2/2 | 7.5 · 7.5 · 6.5 · 7 | **7.2** | 18 px too tall for one view; code 4 px from the gutter rule |
| `/cheatsheets` | the title | 9/5 | - | 6.5 · 7 · 6 · 6 | **6.5** | each title said twice over 12 rows; two rules 40 px apart; number column adds 48 px |
| `/cheatsheet/basics` | the title | 8/5 | - | 6.5 · 7 · 6 · 7 | **6.6** | body 14 px; content starts at 320 px with an index that scrolls away |
| `/reference` | the search field | 13/8 | - | 6.5 · 6.5 · 6 · 6.5 | **6.4** | 154 text blocks under 13 px; "Browse by group" ends 360 px above its neighbour |
| `/reference/builtin` | the list | 10/4 | - | 6.5 · 7 · 6 · 6.5 | **6.6** | three of six screens under 20% filled; one line per entry would halve it |
| `/reference/builtin/builtin-abs` | the function name | 11/7 | - | 7 · 7.5 · 6.5 · 7.5 | **7.1** | example code cut on a phone |
| `/docs` | the title | 12/7 | - | 6 · 6 · 5.5 · 5 | **5.8** | 112 characters a line; decorative tags; grey for whole paragraphs; 79 px more margin on the right |
| `/leaderboard` | the leader's name | 1/5 | 2/4 | 7 · 6 · 7.5 · 7 | **6.8** | 1.5 of 13 places on the first screen; ranks 1 to 3 printed twice; numbers left-aligned |
| `/search` | the search field | 0/2 | - | 7 · 7.5 · 6 · 6.5 | **6.9** | excerpts start in lower case with the title repeated, and end in "i..." |
| `/signin` | the green panel | 0/5 | - | 8 · 8.5 · 7.5 · 8 | **8.1** | 351 px empty band in the panel |
| `/signup` | the form | 1/4 | - | 7.5 · 7 · 7 · 7.5 | **7.2** | "Create my ID" ends at 643 px, 33 px under the fold |
| `/forgot` | the green panel | 0/4 | - | 7.5 · 8 · 7 · 8 | **7.6** | 45 px too tall for one view |
| `/certificate/verify` | the form | 1/3 | - | 7.5 · 8 · 7 · 7.5 | **7.6** | none that matters |
| `/certificate/verify/<unknown>` | "Certificate is not valid" | 0/2 | - | 6 · 6.5 · 5.5 · 6.5 | **6.1** | the message floats at 855 px, away from its title |
| `/privacy` | the title | 11/9 | - | 6 · 6.5 · 5.5 · 6 | **6.1** | 119 characters a line; right edge 1,224 instead of 1,303 |
| `/terms` | the title | 9/7 | - | 6 · 6.5 · 5.5 · 6 | **6.1** | 119 characters a line; right edge 1,224; tags that carry nothing |
| `/no-such-page` | "That page is not here" | 9/5 | - | 7.5 · 6 · 8 · 8 | **7.2** | both buttons cut by the fold (591 to 639 px) |
| `/dashboard` | the green panel | - | 2/6 | 7.5 · 6.5 · 7 · 7 | **7.1** | the panel is cut by the fold; daily goal and review are on the second screen |
| `/account` | the warning | - | 2/4 | 6.5 · 6.5 · 6 · 7 | **6.5** | fields 44, buttons 36 and 40 px; figures start 16 px inside the edge |
| `/achievements` | 7/20 | - | 1/5 | 7 · 7.5 · 7 · 7 | **7.2** | headings sit beside some lists and above others |
| `/xp` | "Level 2" | - | 2/5 | 6.5 · 6.5 · 6.5 · 6 | **6.4** | "Level 2" twice and 215 three times on one screen; "2 per correct answer XP" |
| `/certificate` | the three cards | - | 0/3 | 7 · 6.5 · 7 · 6.5 | **6.8** | "In progress" at 0 lessons; cards cut 123 px under the fold |
| `/certificate/python-foundations-v1` | "Keep going" | - | 1/3 | 6.5 · 6.5 · 6 · 6.5 | **6.4** | the two checks are listed twice; buttons cut 91 px under the fold |
| `/notes` | the title | - | 0/6 | 6.5 · 7 · 6 · 7 | **6.6** | 34% of the first screen is one empty block |
| `/files` | the table | - | 2/3 | 7 · 6.5 · 6 · 7 | **6.7** | the row actions do not line up; date 11 px under the time |
| `/review` | "0" | - | 1/2 | 6.5 · 6.5 · 6 · 6 | **6.3** | the same sentence twice, and "due" three times |
| `/flashcards` | the card | - | 1/4 | 6.5 · 6 · 6.5 · 6 | **6.3** | English words drawn as code ("Choose `all`"); code in cards has no colour; Next is under the fold |
| `/notifications` | the title | - | 1/4 | 6.5 · 6.5 · 6 · 6.5 | **6.4** | two of four visible; about 150 px a row for two short lines |
| `/admin` | the figures | - | 1/1 | 6 · 6.5 · 5.5 · 6 | **6.1** | eight figures in 6 + 2; "74.5" without %; names wrap in three narrow columns |
| `/admin/learners` | the table | - | 2/3 | 6.5 · 5.5 · 5.5 · 6.5 | **6.0** | Edit and Delete are past the edge (content to 1,598 of 1,366 px); 56 of 56 number cells left-aligned |
| `/admin/users/2` | the figures | - | 2/1 | 6.5 · 6.5 · 5.5 · 6.5 | **6.3** | 3,704 px; the right half is empty beside the quiz history |
| `/admin/feedback` | two red buttons | - | 1/4 | 6 · 6 · 5.5 · 7 | **6.0** | solid red Delete on every row; on a phone the name touches the handle |
| `/admin/files` | the figures | - | 1/1 | 6.5 · 7 · 5.5 · 6.5 | **6.5** | two rules 40 px apart under the head |
| `/admin/notifications` | the form | - | 2/1 | 6 · 5.5 · 5.5 · 6.5 | **5.8** | the sent table's actions are off screen (content to 1,406 px); Type and Title fields cut |
| `/admin/recovery` | the request | - | 1/2 | 6.5 · 7 · 5.5 · 7 | **6.5** | control heights 36, 40, 44 in one form |
| `/admin/reports` | the figures | - | 1/2 | 6.5 · 7 · 5.5 · 6.5 | **6.5** | two rules 32 px apart under the head |
| `/admin/activity` | the table | - | 2/2 | 6.5 · 7 · 5.5 · 6.5 | **6.5** | 32% of the first screen is one empty block |

## Order

1. F and C: wrong things, no change of look. 2. V1, V4, V5, V7. 3. A and T. 4. P. 5. The rest of V.

## Code colour Option 1, as applied

Light: keyword `#0a4dff`, string `#0a7d1f`, number `#cf3600`, function names `#c8007a` (bold where defined), operator `#00788c`, comment `#666d66`, names `#0f1a10`, all on white through a new token `--code-ground`. Contrast on white 5.0 to 6.0 for the colours. Dark keeps the staging colours. A called function now takes the function colour in both themes. Three follow-ons were fixed with it: search result names went magenta and are green like the Reference links; turtle slider values were 4.2:1; marked code lines were 4.3:1 and are a 6% tint in light (4.6:1 or more).
