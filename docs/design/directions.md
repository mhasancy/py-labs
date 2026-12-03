# Three visual directions

Built from the patterns in [moodboard.md](moodboard.md). All three use only the existing token families (`primary`, `success`, `warning`, `danger`, `highlight`, `info`) and neutrals from `src/app/globals.css`, the existing fonts (Inter and the Python docs mono stack) and the existing type, radius and shadow scales. None needs a new colour token. Each keeps the hard rules: reduced motion turns non-essential animation off, pointer effects only on fine pointers, no hover-only information, editor and terminal never change size or position, no Sparkles glyph, no em dash.

Mockups (open [mockups/index.html](mockups/index.html) in a browser; each page has a theme toggle):

| Direction | Home | Lab |
|---|---|---|
| A. Terminal Native | [a-home.html](mockups/a-home.html) | [a-lab.html](mockups/a-lab.html) |
| B. Field Notes | [b-home.html](mockups/b-home.html) | [b-lab.html](mockups/b-lab.html) |
| C. Quest Board | [c-home.html](mockups/c-home.html) | [c-lab.html](mockups/c-lab.html) |

## A. Terminal Native

The site feels like a well-made developer tool. Closest to today's identity (the `>` prompt heading, terminal window), pushed further.

- **Layout:** full-width bands on a dot grid. Hero is a split: headline left, live terminal right. Courses are three equal cards in a row joined by a drawn "pipeline" line. App pages use a left rail plus a content column. Lab is an IDE: task panel left, editor top right, terminal bottom right, status bar at the bottom.
- **Type:** Inter for prose, mono for headings' prompt, labels, stats and kickers (`tracking-wider`, `text-2xs` uppercase). Headings `text-4xl` with `tracking-tight`, `>` prompt and blinking cursor (existing `PageHeader`).
- **Motion personality:** crisp and fast. 120 to 200ms, ease-out, no overshoot. Text types or scrambles into place; things snap, they do not float.
- **Token usage:** `primary` for actions, prompt and active rail item; `success` for terminal output, passed checks and the pass pulse; `danger` for errors and fail; `info` for course kind chips; `highlight` kept for concept terms only. Surfaces: `background` page, `card` panels, `popover` terminal, `muted` editor well.
- **Catalogue effects:** split-text reveal (as typing), live terminal typing, glyph field, scroll-drawn course line, spotlight border on course cards, click ripple on buttons, stateful Run button, pass check draw and pulse, fail shake, number tickers, scroll-hide header, rows animate on the leaderboard. No tilt, no magnetic (too playful for this voice).
- **Risk:** can feel cold or "for programmers already" to absolute beginners.

## B. Field Notes

A calm, editorial study space. Reading first, then doing. Lots of air, few colours.

- **Layout:** centred column, generous whitespace, wide margins with marginal notes. Hero is a single large statement with a small inline code sample, not a terminal. Courses are a vertical "syllabus" list with big numerals (01, 02, 03), each row showing its modules without needing hover. Lab stacks vertically on phones and becomes two columns on desktop: the brief reads like a notebook page on the left, editor and terminal stacked on the right.
- **Type:** Inter only for prose and headings, large and tight (`text-4xl`, `font-semibold`, `tracking-tight`, `leading-snug`), `text-md` with `leading-relaxed` for lesson prose. Mono only inside code. Small caps labels with `tracking-wider`.
- **Motion personality:** calm and scroll-led. 300 to 500ms, gentle ease-in-out. Content fades and rises by 8px as it enters; a progress line draws down the page; nothing reacts to the pointer except a soft spotlight on rows.
- **Token usage:** mostly neutrals (`foreground`, `muted-foreground`, `border-subtle`); `primary` used sparingly for links and one action per screen; `highlight-subtle` as a marker-pen highlight behind key terms; `warning` for tips; `success` and `danger` only for results.
- **Catalogue effects:** line-by-line split-text reveal, scroll progress line, sticky module list, reading progress bar, highlighted code line on scroll, pass check draw, fail shake, counter roll-up (quiet, no burst), rows animate on the leaderboard, spotlight on syllabus rows. No tilt, no magnetic, no sparks.
- **Risk:** can feel too quiet for younger learners; motion is mostly on scroll, so the Lab has less "juice".

## C. Quest Board

Learning as a run of missions. Warm, game-like and tactile, without becoming childish.

- **Layout:** bento grid. Hero is a large card with the headline, a level ring and a "today's mission" card beside it. Courses are three chunky cards shown as a path of islands with lock states and XP totals. Lab is a mission screen: mission header with practice status (zero verified XP), checkpoints row, editor and terminal side by side, result card under them.
- **Type:** Inter `font-bold` headings, `text-4xl`; stats and XP in mono `text-2xl`. Rounded pills (`rounded-full`) for chips, `rounded-2xl` for big cards.
- **Motion personality:** springy and responsive. Short springs with slight overshoot (a small overshoot then settle), press-down scale 0.97, pointer reactions on every primary surface. Celebrations are short (under 900ms) and never block input.
- **Token usage:** `primary` actions; `highlight` for XP, levels and the season; `warning` for streaks and rewards; `success` for passed checkpoints; `danger` for failures; `info` for hints. Tints (`X-subtle`) fill chips and big cards' icon wells.
- **Catalogue effects:** tilt and spotlight on course cards, magnetic primary buttons, click ripple, number ticker and counter roll-up, level ring fill with a small burst, toast stack for XP, checkpoints that tick in sequence, pass pulse, fail shake, leaderboard rows animate with own row pinned, season countdown bar.
- **Risk:** heaviest motion budget; must prove the 45 KB Home budget and low-end mobile performance. Game styling can distract from reading if applied to lessons; keep lessons in a calmer variant.

## Comparison

| | A. Terminal Native | B. Field Notes | C. Quest Board |
|---|---|---|---|
| Feel | developer tool | study notebook | game missions |
| Motion budget | small | small | medium to large |
| Pointer effects | spotlight, ripple | soft spotlight only | spotlight, tilt, magnetic, ripple |
| Best for | confident teens and adults | self-directed readers | beginners who need momentum |
| Change from today | small | medium | large |

Recommendation: **A, Terminal Native**, for continuity with the existing app and a clear task/workspace boundary. Choose B if reading comfort is the priority; choose C if progress and missions should lead the experience. This is a recommendation, not an owner decision.

## Review and acceptance

Owner selection, 2026-11-07: **A, Terminal Native, with a signed-in "today" layer taken from C.** Owner's words: "when not logged in Terminal Native and logged in terminal native but with todays mission etc what can help user to remind". This choice approves a visual direction only; it does not approve proposed XP values, placements, course counts, motion tokens or R2 implementation.

- **Guests:** [a-home.html](mockups/a-home.html) as the Home direction. Its sample progress bar and "you" leaderboard row are signed-in elements and must be dropped from the guest page in R2.
- **Signed-in learners:** [a-home-signed-in.html](mockups/a-home-signed-in.html) ([dark](screenshots/a-home-signed-in-dark.jpg), [light](screenshots/a-home-signed-in-light.jpg), [mobile](screenshots/a-home-signed-in-mobile.jpg)). Same A tokens, type and motion. The hero becomes "Welcome back" with a **today's mission** card (borrowed from C) and a `pylabs today` terminal panel listing reminders. C's tilt, magnetic buttons, level ring and bursts are not adopted.
- **Reminders use only data the app already has:** streak with an at-risk state when there is no activity today, daily goal progress (`users.daily_goal`, default 2 lessons), due review cards (`reviewStats`), the next lesson (as on `/dashboard`), the latest verified quiz result, and unread notifications. Proposed mission order: an unfinished lesson first, then the module Lab once it unlocks, then due reviews when no lesson remains.
- **Not proposed:** email, push or scheduled reminders. None exist today, and each would need new infrastructure, consent and privacy-policy changes. Decide separately if wanted.

The toolbar switches themes and enables a reduced-motion preview. Run, failure simulation, Reset, hints and Home/Lab links work. Other navigation targets announce that they are outside this prototype. Example code is read-only. No learner Python runs, no account is created, no progress is saved and no XP is awarded. Visible progress, rank, season and curriculum quantities are sample/proposed data.

The prototypes are static research artifacts, not production components. Their proposed effects and motion variables must be reconciled with the kit/effects catalog in R2. Existing `src/app/globals.css` is unchanged. Do not paste these full pages into Next routes. Scripts are external and the mockup CSP permits only same-origin scripts with no eval; production nonce compatibility, bundle size, Lighthouse and actual runner behavior still require production integration evidence.

| Direction | Home screenshot | Lab screenshot |
|---|---|---|
| A | [Dark](screenshots/a-home-dark.jpg), [light](screenshots/a-home-light.jpg) | [Pass](screenshots/a-lab-pass.jpg), [fail](screenshots/a-lab-fail.jpg) |
| B | [Dark](screenshots/b-home-dark.jpg), [light](screenshots/b-home-light.jpg) | [Pass](screenshots/b-lab-pass.jpg), [fail](screenshots/b-lab-fail.jpg) |
| C | [Dark](screenshots/c-home-dark.jpg), [light](screenshots/c-home-light.jpg) | [Pass](screenshots/c-lab-pass.jpg), [fail](screenshots/c-lab-fail.jpg) |

Executed checks belong in [TESTING_EVIDENCE.md](../TESTING_EVIDENCE.md#addendum-2026-11-07-r1-design-directions), not this acceptance record.

