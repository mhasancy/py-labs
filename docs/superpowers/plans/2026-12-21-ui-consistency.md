# UI consistency plan, 2026-12-21

Findings and research: [UI_CONSISTENCY_REVIEW_2026-12-21.md](../../UI_CONSISTENCY_REVIEW_2026-12-21.md). Every task changes presentation only: no route, action, database, XP rule or lesson content changes. Each pull request is a draft, stacked on the one before it, with before and after screenshots, an AGENT_LOG entry and results in TESTING_EVIDENCE.md. Tick a box when its task lands on the branch.

## Global constraints

- The rule tests stay green: `tests/theme-tokens.test.ts`, `tests/ui-rules.test.ts`, `tests/accessibility-tokens.test.ts`. A rule changes only with DESIGN_SYSTEM.md in the same commit, and the pull request says why.
- Colour only from tokens, text and space only from the roles in `src/app/system.css`, motion only from the motion tokens, no em dashes, no sparkle icons.
- Home, the header and the footer keep their layout; a change there is named in its pull request for the owner.
- Before and after: the same build, the same routes, 1366x610 and 390x844, dark and light.

## PR 1: Links (branch `agent/blissful-knuth-ciks9o`)

- [x] Review and plan documents
- [x] `text-link`: green (`primary-text`), a thin underline at 60% that turns solid and 2px on hover and keyboard focus; size and weight from the text around it
- [x] `text-link-quiet` for places that are already a list of links (footer, breadcrumbs, metadata): grey, underlined, foreground on hover
- [x] A link on a `field` takes the field's ink
- [x] Lesson text links (`.prose-lesson a`) look the same as `text-link`
- [x] Replace raw `underline`, `underline-offset-*` and colour overrides on links with the two classes
- [x] Help links ("How ... works") at 16px with a help icon, and room above them in a page head
- [x] Labs hub: `head-bare` draws no rule, as its comment says (the drawn rule sat on the help link and doubled "Today's challenge")
- [x] Rule test: a link class carries no colour or underline utility of its own; DESIGN_SYSTEM.md Links updated
- [x] Screenshots, tests, build, AGENT_LOG, TESTING_EVIDENCE

## PR 2: Readable text (branch `agent/blissful-knuth-ciks9o-2-text`)

- [x] `text-xs` 14px on every screen
- [x] Code 14px (`text-code` and the editors), checked for overflow at 390 and 320; the type ladder test treats code as its own face with a 14px floor
- [x] Sentences set in `text-sm` or `text-xs` move to `text-base` (Labs hub cards, lesson cards and notes, Guide notes, Leaderboard note, Forgot password choices, search descriptions, form hints that are sentences)
- [x] Screenshots, tests, build, records

## PR 3: Alignment (branch `agent/blissful-knuth-ciks9o-3-align`)

- [x] `.tabs` on the content edge, and a wrapped second line without a 20px gap
- [x] The quick-links row on a page that opens on a field takes the field's ground
- [x] One rule under a page head (Labs hub "Today's challenge"), done in PR 1
- [x] Space between "Lessons in this module" and the lesson title on a phone
- [x] Module page: six buttons leave one alone on a second row at 1366; group the cheat sheet and flashcards ("Revise with")
- [x] Quizzes on a phone: the four jump links wrap into two loose rows
- [x] Keyboard reach for scrolling code: the Projects sample output (the binary search lesson's two editors stay: their text area moves through the code by keyboard, and CodeMirror owns the scroller)
- [x] Found in the after pass: heads pushed 60px down by a leading script (Projects, Interview questions, About), field hints at 13px on no measure and not named to their field, a full-width class code field, a long inline code token past a 320px screen
- [x] Screenshots, tests, build, records

## PR 4: Finding features (branch `agent/blissful-knuth-ciks9o-4-find`)

- [x] Phone Playground: examples in one row that scrolls sideways, a toolbar in two tidy rows, the editor on the first screen, and the file tools named on a phone where no tooltip opens
- [x] Dashboard shortcut row in the shared link look, done in PR 1 (outline buttons)
- [x] Search: a part of PyLabs shows its first lines, not the whole entry, done in PR 2
- [x] Drive: accepted file types stay always shown (owner, 2026-12-01, noted in `files/page.tsx`); not changed
- [x] Guide entries: the Playground steps already name Save, Reset and Clear, which phones now show; nothing else changed
- [x] Screenshots, tests, build, records

## PR 5: Motion (branch `agent/blissful-knuth-ciks9o-5-motion`)

- [x] One hover and focus language: links thicken their underline (PR 1), rows move their chevron, buttons press; all on the motion tokens. The wedge in a press now leans on keyboard focus as well as on hover
- [x] Two small moments in that language: the Guide's compass swings its needle to north, a link that leaves PyLabs lifts its arrow
- [x] Found on the way: three links that open a new tab (the lesson's Python docs, two admin pages) did not say so; they now carry the arrow and the spoken note
- [x] Checked with reduced motion and with Pause motion
- [x] Screenshots, tests, build, records

## PR 6: Final pass (branch `agent/blissful-knuth-ciks9o-6-close`)

Found by `pnpm audit:ui` on every page with `main` built beside it; each one is on `main` too.

- [x] Sign-in, sign-up, recovery and certificate check: the form holds its column from the first paint, so it no longer jumps across when the brand side arrives (a 0.406 layout shift on about one load in three)
- [x] Review: the box ladder is drawn on one track that takes the free width, so each line is longer than the one before at every width (on a phone boxes 3 to 7 had one length, on a laptop the last line was shorter than the sixth), "Mastered" sits under its interval, and the counts stand in one right-aligned column; nothing runs past a 320px screen
- [x] Header (owner's shell, named in the pull request): the XP chip grows to 44px on a touch screen with `tap`, like the buttons beside it; 36px with a mouse as before
- [x] A rule test holds the sign-in form's column
- [x] Found by the closing capture: the lesson's Python docs rows underlined their titles beside reference rows that do not; a row's title is plain, and the docs row ends in its arrow
- [x] Screenshots, tests, build, records

## Close

- [x] Final pass of the capture script on the last branch; compare with the before numbers in the review (review section 6)
- [x] Summary for the owner: what changed, pull requests in merge order, what to check on staging (in the session's closing message and the last pull request)
