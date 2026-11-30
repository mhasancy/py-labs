# UI audit plan, 2026-11-30

Status: built on 2026-11-30, uncommitted. The owner chose the whole plan with code colour Option 2. Where the build differs from the line as written, the line says so.

Seen: 67 page views (signed out, learner with data, operator) in light at 1366x610, 12 of them in dark and 36 on a 390 px phone, 21 full pages, plus a quiz in progress, flashcards, a whole lesson, Home while scrolling and the menus. Measured on every view in light at 1366 and 390 and dark at 1366: page height, edges, text sizes, gaps, control heights, cut text, sideways overflow, page errors. No page scrolls sideways or throws. The impeccable detector finds nothing in `src`.

Not seen in the audit: program output (the runner was not started), quiz and exam results, review with cards due, an issued certificate, real phones. Quiz results and a review with cards due were looked at after the build.

## C. Code colours in light

Measured on the rendered glyphs in the real editor, CIEDE2000 between the mean ink of two roles. The last change measured solid swatches; a 14 px stroke is mostly blended edge, so dark browns, greens and teals fall back to ink.

| Pair in light | Now | Option 1 | Dark theme, for scale |
|---|---|---|---|
| name and string | 15.7 | 21.9 | 24.9 |
| name and function being defined | 12.2 | 33.4 | 21.1 |
| name and function being called | 16.9 | 32.8 | 20.6 |
| name and comment (also italic) | 9.3 | 12.6 | 22.3 |
| closest pair, comments and the shared function hue left out | 12.2 | 18.9 | 20.6 |

- [x] C1 Option 1 (recommended): white code ground in light, brighter and fewer hues. keyword `#0a4dff`, string `#0a7d1f`, number `#cf3600`, function names `#c8007a` (bold where defined), operator `#00788c`, comment `#666d66` italic. Contrast on white 5.0 to 6.0; inline code and static blocks take the same white ground, because on today's grey-green number and operator fall under AA. Needs the owner: the floor in light goes from 5.8 to 4.5 (WCAG AA) and light roles no longer share the dark hues. Option 2 keeps today's ground: number 4.2 and operator 4.4 fail AA. Option 3 puts the dark code window in the light theme. Built as Option 2 on the owner's choice: the same hues on today's ground, with string `#08781c`, number `#c23200`, operator `#00727f` and comment `#606760` a step darker, so every role reaches 4.7:1 there. Rendered: closest pair without comments 18.8 (was 12.2), strings 21.2 from names, functions 35.8 and 37.0, comments 11.9.
- [x] C2 The white band on line 1 of every editor nobody is typing in: show the active line only while focused (`code.tsx:117`, `playground-client.tsx:512`).
- [x] C3 Code starts 4 px from the gutter rule: 12 px, the same as `CodeWindow`.
- [x] C4 The rule test measures rendered distance (blended stroke), not swatches, so this cannot come back.

## F. Faults (wrong, not taste)

- [x] F1 Flashcards paint English as code ("Choose `all` that apply", "the `next` letter", "What does this `print`?"). About a third of the prompts hold such a word. Shade only calls, brackets and marked code (`python-code.tsx:141`).
- [x] F2 Quiz prompts do the opposite: `range(1, 5)` and `enumerate()` stay plain. One renderer for both.
- [x] F3 Exam heads say "Time: no limit", but an attempt is refused after 60 minutes (`assessment.ts:20`, `:96`). Say "Finish within 1 hour" on the three exams and the quiz page, and in the running attempt. The running attempt says "Finish by" and the time.
- [x] F4 Exams say "Start quiz", "Retake quiz" (`quiz-runner.tsx:162`, `:178`): "exam".
- [x] F5 A finished module still says "Start the module" (`module/[id]/page.tsx:118`): "Next module", with "Read again" beside it.
- [x] F6 "In progress" on courses with 0 lessons done (`certificate/page.tsx:44`, `course/[courseId]/page.tsx:71`): "Not started".
- [x] F7 "2 per correct answer XP" on the XP page: "2 XP per correct answer".
- [x] F8 XP: the "XP by category" heading hangs at the bottom of its list.
- [x] F9 Admin notifications: the sent table is 704 px in a 605 px space, so its actions are off screen; Type and Title are cut.
- [x] F10 Drive: the action icons do not line up (a .csv row starts 44 px further right). Keep an empty place for Run.
- [x] F11 Lesson worked examples: the editor is 127 px too narrow for its own line, a beginner must scroll sideways. Give it the wider column, stack below `xl`.
- [x] F12 The leaderboard prints ranks 1 to 3 twice, on the podium and in the table. The table starts at 4.
- [x] F13 Phone: flashcards drop "Next card" to a second row; the admin feedback name touches the handle; a wrapped breadcrumb starts with "/".
- [x] F14 Account is named five ways ("Start free", "Create a free ID", "Create a free account", "Create free account", "Create one free"): "Create a free ID" everywhere, "Start free" in the header only.

## V. One view at 1366x610

- [x] V1 Footer: 854 px on every page, 1.4 screens, 416 of them the wordmark. Playground content is 628 px, its page 1,482. Keep the wordmark and the "Next" band on Home, courses and course; a compact footer (about 200 px) elsewhere.
- [x] V2 Courses: no course on the first screen. Head becomes one line with the lede beside it, so the first course shows with its button.
- [x] V3 Dashboard: the green panel is cut by the screen. Smaller title and map, so panel, daily goal, review and weak areas share the first screen. Sessions leave (they are on Account). All of it is on the first screen.
- [x] V4 Quiz and exam in progress: the head goes, "quiz" title once, question, answers and Next on one screen; a program and its answers side by side from `lg`; match questions in two columns. Measured on the for-loop quiz: Next ends at 353 to 615 over its 12 questions; 11 fit the screen and one is 5px over.
- [x] V5 Quiz and exam start: facts once ("Best 10/10" and "Completed (10/10)" and two sentences about retakes are one line).
- [x] V6 Pages that miss by little: playground 18 px, final exam signed out 126, placement 22, module exam 36, certificates 123, course certificate 91, not found 149 (its buttons are cut), notes 167.
- [x] V7 Leaderboard: 1.5 of 13 places visible. Compact head with the tabs and season in it, podium in three columns, own row always shown. Podium and two more places, and the reader's own rank and XP in the head.
- [x] V8 Module: one lesson visible. Two-line rows, so four fit.
- [x] V9 Signed out, module and Lab pages repeat the same sign-in block 4 to 8 times: one prompt, tasks as a list.
- [x] V10 Lab task signed out: the head drops 67 px because the prompt beside it is taller. Align to the top, prompt as a thin bar.
- [x] V11 Lesson sections over one screen (toolkit 662, turtle 676, worked examples 642, pitfalls 613, real world 784, next 651): trim to one. Mostly: 607 to 630 on the for-loop lesson. The worked examples of first-program are 673, because their tallest example sets the height.
- [x] V12 Notifications: two visible. One line for kind, date and actions, so four fit.
- [x] V13 Cheat sheets: "Getting Started, cheat sheet" over "Getting Started" in all 12 rows. Title once, one-line rows.
- [x] V14 Admin overview: names in three lines in three narrow columns. Two wide columns, empty panels last. Learner page: quiz history takes the empty half beside it.

## A. Alignment and spacing

- [x] A1 Figures (`StatStrip`) start 16 px inside the edge that every heading starts on, and nothing there takes a hover. First cell flush.
- [x] A2 Right edge: content ends at 1303, legal pages at 1224, the console at 1311. One edge.
- [x] A3 Two rules 33 to 41 px apart under the head (cheat sheets, reference, XP, admin feedback, recovery, reports, overview). One rule.
- [x] A4 The head rule is green on some pages, grey on others and missing on the rest. One rule, one colour, on every compact head.
- [x] A5 Lesson "Common questions" is about 380 px narrower than the rest and opens with "+", while Notes opens with a chevron. Same width, same mark.
- [x] A6 Home: the pause button touches the floating tools.
- [x] A7 Certificate not found: the message floats far from its title.
- [x] A8 Achievements, XP and dashboard: heading beside, above or under its list on one page. Beside, at the top.

## T. Type, controls and words

- [x] T1 `h1` in one family is 48, 64 or 127 px (XP 127, leaderboard, quizzes, Lab index and reference entry 64, the rest 48). Ledger, bench and reader pages: `text-page`.
- [x] T2 Control heights 36, 40, 44 in one form (account, Drive, admin). Fields and their button share one height.
- [x] T3 About 45 headings in Title Case ("Spaced Memory Review", "Ways Back In", "All Notifications", all docs and policy heads). Sentence case, as the system says. Lesson and module names stay.
- [x] T4 Quiz answers in English are set in code type. Code type only for code and printed output.
- [x] T5 A hovered quiz answer has a border as strong as the chosen one. Lighter hover.
- [x] T6 Bell titles are cut ("Season 3 ends on 31 Decemb..."). Two lines.
- [x] T7 Drive and learners: the date is 11 px under the time. One line at 14 px, date first. Date first at 14px with the time under it: one line did not fit the table.
- [x] T8 Docs: decorative tags ("Cloud Sync", "Version Safe", "UI Controls"), "30 Qs · 1 hour", secondary text for whole paragraphs. Body in foreground, tags out.
- [x] T9 Admin: solid red Delete on every feedback row (outline), Title Case figures, "74.6" without "%", "Shown" pill taller than its neighbours. "Shown" stays: it is a button, not a badge.
- [x] T10 XP: "Level 2" twice and "215" three times on one screen.

## Order

1. C and F. 2. A and T (shared parts first, so pages change once). 3. V.
