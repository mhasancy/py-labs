# UI consistency review, 2026-12-21

- **Owner's brief:** make the site's UI and UX polished and consistent with no visible problems: one clear link style, aligned layouts, no text that is too small, features that are easy to find and understand, the design system applied on every page, tasteful motion that respects reduced motion, and no change to behaviour or lesson content.
- **Plan and task list:** [superpowers/plans/2026-12-21-ui-consistency.md](superpowers/plans/2026-12-21-ui-consistency.md).
- **Earlier work this builds on:** PRs 173, 174, 175, 177, 178 and 180 are merged (quick fixes, the Home index, SVG drawings, Dashboard in the header, Picture it diagrams, the quick-links row). Nothing here redoes them. The design system in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) and its rule tests stay the base; this review finds where pages drift from it and where the system itself leaves a gap.

## 1. Short version

The token layer is sound: every text colour reaches 4.5:1 on every surface in both themes (`tests/accessibility-tokens.test.ts`), no page overflows a 390px screen, and type and space roles are held by `tests/ui-rules.test.ts`. What a visitor notices is elsewhere:

1. **Links have no single look.** Text links in page content come in three colours (white, grey, green), five sizes (14, 16, 20 and 24px, plus headings) and four weights, with or without an underline. 25 of 74 pages mix two or more of these in their own content. The shared `text-link` class draws an underline but sets no colour, so a link inside grey text is grey with a faint 45% underline and is easy to miss ("Python projects" on Courses, "Python interview questions" on Quizzes, the deck links on Flashcards).
2. **Small text.** `text-xs` is 13px on screens wider than a phone. It sets the header XP badge, "Sign in to track" tags on course pages, lesson progress, dashboard captions, form hints and the Playground status bar. Whole sentences are set at 14px where the design system asks for 16px (Labs hub, lesson cards, notes on the Guide, the Leaderboard note, the Forgot password choices). Code is 13px in lessons, the text learners read most.
3. **A few things do not line up.** The Read, Lab and Quiz tabs stick out 4px past the content edge on both sides (12 pages). The "How this works" links touch the text above them and the head's rule below. The quick-links row is a dark strip between a green header and a green course banner. The Labs hub draws two rules on top of each other.
4. **Help is there but hard to see.** Every feature page has a "How ... works" link to its Guide entry, set at 14px with no gap and no icon. On a phone the Playground's five examples fill the first screen and its toolbar breaks into three ragged rows.

## 2. How this was measured

- A production build (`pnpm audit:ui:serve`, port 3310, throwaway database) of `main` 5fe48bd.
- 74 routes: 50 signed out, 17 as a new learner, 7 as the operator. Each at 1366x610 (the owner's screen) and 390x844, in dark and light: 296 page loads, reduced motion so every frame is final, fonts loaded and streamed sections resolved. No page errored.
- In each page a script recorded every visible link (size, weight, colour, underline, contrast against its real ground, height), every text under 14px and every sentence under 16px (SVG labels at their drawn size), edges that sit 2 to 6px off an edge shared by three or more blocks, and targets under 24px on a phone.
- The first screen of every page and full pages in dark were looked at by eye, with the Explore menu and the phone menu open.
- The scripts are not in the repository (scratch tools); the numbers below come from them.

## 3. What the best learning sites do

Read on 2026-12-21. Competitor features were covered in [COMPETITOR_REVIEW_2026-12.md](COMPETITOR_REVIEW_2026-12.md) and the Home mood in [design/moodboard.md](design/moodboard.md); this pass looked only at links, type, lesson pages, the playground, dashboards, empty states, navigation and motion.

| Area | What good sites do | Source |
|---|---|---|
| Links | Text links are one colour and underlined. The underline is thin and set a little below the letters; on hover it gets thicker. Only links whose place already says "link" (navigation, breadcrumbs, a row with an arrow) drop the underline. | GOV.UK Design System, Links, and "Making links easier to see and read on GOV.UK" (2021); Atlassian Link usage; Red Hat Links; USWDS Link |
| Link colour | A link that differs from the text around it by colour alone needs 3:1 against that text; an underline removes the need. Hover and focus look the same. | WCAG 2.2 technique G183; Red Hat focus guidance |
| Reading text | 16px body, line height 1.5 to 1.75, lines of 45 to 90 characters (66 ideal). Docs sites (MDN, Stripe, GitHub Docs) all set 16px body. | USWDS Typography; erfi.dev reading-column survey |
| Lesson pages | Every example has a Run button; each tutorial ends with a clear "Next" link; a table of contents sits in the left rail or the body, not the right (right-rail blindness). | Programiz PRO, "Making learning to code interactive"; Programiz tutorials; NN/g Table of Contents |
| Coding workspace | A fixed shell (navigation, progress) around a workspace (lesson, editor, output); Back and Next in a corner; "Get unstuck" in one place. | Codecademy learning environment redesign; Codecademy help centre; Exercism online editor |
| Dashboards | One big Start or Continue action at the top; progress said as "3 of 22"; the next step already picked. | Khan Academy student dashboard (2026); Duolingo path design |
| Empty states | A short positive title, one sentence on what fills the space, one action; left-aligned; an optional picture that relates to the situation. | Carbon Empty states; Supabase Empty states; Material Empty states |
| Navigation | Show top-level navigation on desktop; hidden menus are found about half as often. Menu text must contrast with its ground. | NN/g Hamburger menus; NN/g Menu-design checklist |
| Motion | Respect reduced motion case by case: drop movement, keep colour changes. Every control answers hover, press and focus. | Chrome Modern Web Guidance (Motion, Natural interactions); WCAG 2.3.3 |
| Award sites | Education sites that win (Awwwards 2025 to 2026: Bettr Academy, CambriLearn, LABASAD) are praised for clear information architecture over a dense catalogue and colour-coded courses, not for effects. Awwwards weighs design 40%, usability 30%. | Awwwards site pages |

PyLabs already follows most of this: colour-coded courses, a Run button on examples, a pinned next lesson on the dashboard, grouped navigation with descriptions, empty states with an icon and one action, and a reduced-motion rest state. The gaps are the four in section 1.

## 4. Findings

### Links

| # | Finding | Evidence |
|---|---|---|
| L1 | Text links in content take three colours, five sizes, four weights, underlined or not | 25 of 74 pages mix them; Courses, Quizzes, Flashcards, Certificates, Sign in, Dashboard, XP, Guide, Projects, Playground |
| L2 | `text-link` sets no colour, so a link in grey text is grey with a 45% underline | Courses lede "Python projects", Quizzes lede "Python interview questions", Playground "Start with the first lesson", Flashcards deck links, Sign in "Forgot your password?" |
| L3 | Lesson text links (`.prose-lesson a`) use `--primary` and a 2px offset; `text-link` uses no colour and 0.25em | `globals.css`, `flow.css` |
| L4 | 24 files use raw `underline`, `underline-offset-*` or `decoration-*` instead of `text-link`; about 20 more pair `text-link` with a colour of their own | static count of `src/app` and `src/components` |
| L5 | Standalone links at 14px beside 16px text; on a phone they are 17 to 23px tall | "How quizzes work" 17px, "See the full ... board" 20px, "7 Lab tasks" 20px |
| L6 | The same job, different looks: "Create a free ID" is bold white, "Forgot your password?" grey and small, in one form | Sign in |

### Text size

| # | Finding | Evidence |
|---|---|---|
| T1 | `text-xs` is 13px from 640px up | header XP badge (24 pages), "Sign in to track" (13 pages), lesson "0/7 done", dashboard captions, Sign up and Account hints, Lab kind labels, Playground status bar |
| T2 | Sentences at 14px where the rule is 16px | Labs hub practice cards, lesson "Neat output" cards and the "Free account" note, Guide notes, Leaderboard note, Forgot password choices, search result descriptions |
| T3 | Code at 13px in lessons and activities, 14px in the Playground editor | 432 code runs at 13px on desktop pages |
| T4 | Diagram labels about 13px at phone width | for-loop, OOP and binary search diagrams (acceptable after PR 180; watch) |

### Alignment and spacing

| # | Finding | Evidence |
|---|---|---|
| A1 | `.tabs` run 4px past the content edge on both sides | every lesson, Lab and quiz page, the Quizzes jump links (12 pages, both widths) |
| A2 | The extra line of a page head ("How ... works") has no space above it and sits on the head's rule | Labs, Quizzes, Leaderboard, Drive, Review, Dashboard, Notes, XP |
| A3 | The quick-links row is a dark strip between a green header and a green field | the three course pages |
| A4 | Two rules on top of each other | Labs hub: the head's rule and "Today's challenge" |
| A5 | "Lessons in this module" touches the lesson title on a phone | every lesson at 390 |
| A6 | Phone Playground: examples wrap into four rows and fill the first screen; the toolbar breaks into three rows | Playground at 390 |

### Finding features

| # | Finding | Evidence |
|---|---|---|
| F1 | "How ... works" links are small, cramped and have no icon, so they read as fine print | 15 feature pages |
| F2 | The Playground editor starts below the first screen on a phone | Playground at 390 |
| F3 | The dashboard's shortcut row (Your notes, Certificate, Season board, Classes) is a third link look | Dashboard |
| F4 | A search result for a part of PyLabs prints the whole Guide entry at 14px | Search "list" |
| F5 | Drive lists 56 accepted file types as one paragraph above the fold | Drive |

### Kept as the owner decided

Home's scale and scenes, the Run it palette, Trace (pointer, gutter, scope, minimap, field), the course card's staging spacing, the Lab hub's staging title, the header and footer layout, the bottom tabs and menus on phones, and the quick-links row (PR 180) all stay. Where a fix touches the shell (header XP badge size, footer link look), the pull request says so.

## 5. Order of work

Stacked draft pull requests, each with before and after screenshots at 1366 and 390. Details and tick boxes are in the plan.

1. Links: one look for a link in content, one quiet look for the footer and breadcrumbs, help links with an icon and room around them.
2. Readable text: nothing under 14px, sentences at 16px, code at 14px.
3. Alignment: tabs on the content edge, the quick-links row on coloured pages, one rule under a head, phone lesson head.
4. Finding features: the phone Playground, dashboard shortcuts, search results, Drive file types.
5. Motion: one hover and focus language for links and rows, checked with reduced motion.
6. Final pass: what the closing audit of every page found that predates this work (the sign-in form's jump, the review ladder at narrow widths, the header XP chip's touch size).

## 6. Result

The same capture as section 2, run on the last branch (part 6) and compared with the numbers above. Details and the side-by-side `pnpm audit:ui` runs are in `docs/TESTING_EVIDENCE.md` (UI consistency parts 5 and 6).

| Measure | `main` 5fe48bd | After part 6 |
|---|---|---|
| Page loads with an error, pages wider than their screen | 0, 0 | 0, 0 |
| Looks of a text link in page content | 6, mixed on 20 pages | One: green and underlined (343 of 379), plus a coloured field's ink on that field |
| Text under 14px, not code | 208 on 32 pages | 0 |
| Code under 14px | 1092 runs | 8, Home's own scale |
| Sentences under 16px | 296 | 188: the footer's line on every page, and 14px metadata and field hints |
| Edges 2 to 6px off a shared edge (top 60 groups) | 159 | 90 |
| `pnpm audit:ui`, pages with findings (of 50) | 31 | 14, all speed budgets that `main` misses too |

Left as they are: Home's scale and scenes, the header and footer layout, Drive's file-type list, the Playground's desktop toolbar (all the owner's), the admin bar's back link (toolbar chrome), and the speed budgets that predate this work (the Playground's 427 KB script, scroll frame rate on reading pages at a quarter of this machine's speed). Not checked: a real phone, a screen reader, hosted speed.

