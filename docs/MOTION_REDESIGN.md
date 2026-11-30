# Motion redesign: the pointer leads

Branch `redesign-claude`, on top of the Trace redesign ([REDESIGN_CLAUDE.md](REDESIGN_CLAUDE.md)). Started 2026-11-30. Executed results go to [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

## Brief

The owner asked for animation, spacing and interface quality at the level of tastecode.dev and tasteskill.dev, using three.js, Motion or GSAP as needed, so that a visitor is led through the whole site, navigation included. The `design-taste-frontend` skill (2.5.1) supplies the method.

## What the two reference sites do well

Studied in a browser on 2026-11-30. The grammar is taken, none of the code, copy, pictures or signature effects (no dither, no sunrise glow).

1. A live hero that enters once and then stands.
2. Inertial scrolling, so long scenes feel continuous.
3. One pinned story of several screens in which the product performs itself.
4. Generous sections with one idea each, large quiet type on hairlines.
5. A full-screen colour scene before the end and a wordmark the width of the page.

## Direction

Trace already says that a program is read one line at a time and that one wedge, the pointer, marks the current line. The motion layer gives that pointer a job: it leads.

| Place | What the pointer does |
|---|---|
| Home hero | Walks a WebGL field of the real curriculum, one bar a lesson, and each lesson stands up as it runs |
| Home headline | Types itself on load, then one word is deleted and retyped (line, loop, idea, test, bug) |
| Home write, run, fix | The scroll types a program, a cursor presses Run, the traceback streams in, the pointer marks the line, the letter is typed and the tests pass |
| Home trace | `evens.py` is written key by key when it is scrolled to, with one slip seen and corrected, and then traced from line 1 |
| Section titles | Type themselves when scrolled to; a page title types when its page is opened by a link |
| Home story | A pinned five-line program. Scrolling runs it, and each line swaps the stage for the real thing |
| Home path | Three course sheets stack on one another |
| Home close | The wedge grows until it fills the screen |
| Section bar | Stands on the section in view, in a bar that names every section of Home |
| Header | Glides between sections under the mouse and returns to the current one; a run line shows how far the page has been read |
| Every page head | Rides the rule under the title once, on load |
| End of every browse page | Names the next page. The link floods when pointed at |
| Footer | The wordmark is written in lines of code that draw in and part around the mouse |

## Rules kept

- Colour tokens, type, radius and the "no pills, no hover lift on resting surfaces, no tilt" rules are unchanged.
- Lessons, quizzes, exams, Labs, the playground and admin have no scroll motion and no inertial scrolling.
- `prefers-reduced-motion` and "Pause motion" rest every effect on its end state. The server HTML is the finished page. Without WebGL or scroll timelines the page is whole.
- Nothing fades in card by card while scrolling. Motion is limited to the hero entrance, the named scenes and the hover layer.
- One WebGL context on the site at a time, only on Home for a signed-out visitor, loaded after first paint, stopped off screen and in a hidden tab.

## Where the skill and the owner's brief differ

The skill's house rules ban smooth-scroll libraries. Both reference sites use one and the owner asked for that feel, so Lenis runs on browse pages only, for a wheel, never for touch, the keyboard or a reading or coding page. The skill's own kit (`system.css`, palettes, deals) is not copied in: PyLabs has a design system, and its tokens stay the source.

## Dependencies

| Package | Version | Why | Where it loads |
|---|---|---|---|
| `lenis` | 1.3.27 | Inertial wheel scrolling | Browse pages, fine pointer, motion on |

GSAP is not used: CSS scroll timelines and one small progress hook do the same scrubbing with no extra weight and no non-OSI licence. `three` and `motion` were removed on 2026-11-30 ([TASTE_AUDIT.md](TASTE_AUDIT.md)): the field is now plain WebGL 2 with the same shaders, and the two primitives that used Motion are CSS. Every scene and entrance is kept.

## Tasks

- [x] Study both sites, read the skill, read the current shell, Home and motion code
- [x] Add and pin dependencies
- [x] `src/app/flow.css`: entrances, scenes, hover layer, next band, wordmark
- [x] `use-scroll-progress`, `SmoothScroll`
- [x] Home: 3D hero, pinned story, course sheets, statement, certificate, closing flood
- [x] Header: gliding pointer, run line, field mode over the Home hero, mobile menu entrance
- [x] Footer: wordmark; next band on browse pages
- [x] Page heads, buttons, rows, tabs, courses and course pages, sign-in side
- [x] Spacing pass
- [x] Update tests that pin replaced markup, DESIGN_SYSTEM.md, AGENT_LOG.md
- [x] Light look only (owner, 2026-11-30): a few screenshots and one typecheck. No suites, no skill gate. Seen: Home (desktop dark and light, phone dark), courses, a course, Lab, leaderboard, all signed out. Not seen: signed-in Home, reduced motion, other browsers

### Second round (2026-11-30): typing, and the owner's own screen

The owner saw no typewriter effects and little motion. Two causes: none had been built, and the pinned scenes needed 43rem and 40rem of height while the owner's 1366x768 screen leaves the page about 600px. The first round was only looked at in 1440x900.

- [x] Pinned scenes from 48rem wide and 30rem tall, with a compact layout below 46rem tall or 72rem wide; write, run, fix also pins on phones
- [x] `TypedHeadline`, one pause button for the whole first screen (`hero-hold.ts`)
- [x] `WriteRunFix`: scroll-typed scene. The traceback and the output are what CPython prints for that program
- [x] `TypedText` on section titles, page titles and the next band; server HTML stays plain text
- [x] `WordmarkLines`, section frames
- [x] Light look at 1366x610 and 375x812, dark, signed out. Typecheck, lint and suites not run in this round
- [x] Removed the typing Python prompt from the hero (owner: it looked bad)

### Third round (2026-11-30): predictable links

- [x] Measure every clickable on 52 page views, signed out and signed in
- [x] One link rule (DESIGN_SYSTEM.md, Links) applied to rows, text links, footer, breadcrumbs, letters, previous and next
- [x] The wedge is only "here" or "next" again: hover wedges on rows removed
- [x] Margin marks without names replaced by a named section bar; a line under the hero says its rows can be pressed
- [x] The Run button of the scroll-typed scene really runs it; test marks are no longer empty boxes
- [x] Same words, same place: course, quiz, exam, Lab and certificate labels
- [x] Sign in returns to the page it was pressed on (lesson, notes, Lab, module Lab, flashcards)
- [x] Dead ends: the signed-in link to /forgot, the signed-out file name button
- [x] Next stop added to dashboard, notes, files and certificate check
