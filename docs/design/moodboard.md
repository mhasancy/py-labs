# Moodboard (redesign phase R1)

Patterns collected for the PyLabs redesign (see [REDESIGN_PLAN.md](../REDESIGN_PLAN.md)). These are patterns to rebuild with our own tokens, never copies of a product's branding, art or layout. Component sources and licences are in [SOURCES.md](SOURCES.md); the three directions built from these patterns are in [directions.md](directions.md); mockups are in [mockups/](mockups/index.html).

Reference screenshots below are attributed research captures, not licensed application assets. Do not ship them in the product. Mobbin subscriber content is not copied. The previews themselves contain only original HTML/CSS/JavaScript and existing PyLabs tokens.

## Visual reference board

Captured 2026-11-07. These frames document layout ideas; static screenshots do not demonstrate animation behavior.

| Reference | Capture | Pattern adapted for PyLabs |
|---|---|---|
| [Framer education catalogue](https://www.framer.com/marketplace/templates/categories/education/) | ![Framer education catalogue](screenshots/reference-framer.jpg) | Course-first information hierarchy and concise course cards; translate to three prerequisite-aware courses. |
| [SkillClass by Soyeb](https://www.framer.com/marketplace/templates/skillclass/) | ![SkillClass reference](screenshots/reference-skillclass.jpg) | State the learning outcome before the syllabus; B uses editorial spacing without the template artwork or branding. |
| [Motion examples](https://motion.dev/examples) | ![Motion example catalogue](screenshots/reference-motion.jpg) | Isolate interactions by purpose: result feedback, counters and layout transitions. Do not import the showcase's heavy 3D scene. |
| [shadcn blocks](https://ui.shadcn.com/blocks) | ![shadcn layout reference](screenshots/reference-shadcn.jpg) | Task rail plus workspace for A, clear separation of navigation and activity. |
| [GSAP showcase](https://gsap.com/showcase/) | ![GSAP showcase reference](screenshots/reference-gsap.jpg) | Gallery rhythm and staged sections for marketing only; no pinned editor or scroll takeover. |

Research access: Framer, Motion, GSAP, shadcn, Land-book and Magic UI were rechecked in this session. Awwwards timed out, Codrops returned 403, and Godly redirected to Recent, which the search tool could not retrieve. Their older draft entries below remain candidate references, not newly verified observations. Mobbin's public landing page was inspected; subscriber flow research is deferred because no authenticated session is available. This limitation does not prevent comparing the three original directions.


## Task list

- [x] Read `docs/REDESIGN_PLAN.md`, `docs/DESIGN_SYSTEM.md` rules and `src/app/globals.css` tokens
- [x] Browse public sources (Framer, GSAP, Motion, Awwwards, Godly, Land-book, Codrops, galleries)
- [ ] Optional follow-up: inspect Mobbin subscriber flows when the owner supplies an authenticated session. No private flows were reviewed.
- [x] Write pattern list (this file)
- [x] Write `SOURCES.md` (components and licences)
- [x] Write `directions.md` (three directions)
- [x] Build six mockups in `mockups/` (Home and Lab per direction, plus an index)
- [ ] Check mockups in the browser (both themes, reduced motion, phone width)
- [ ] Owner picks a direction (record the pick here and in `REDESIGN_PLAN.md` R1)

## Sources browsed (2026-11-07)

| Source | URL | What it gave |
|---|---|---|
| GSAP showcase | https://gsap.com/showcase/ | Portfolio-grade scroll scenes; mostly kinetic type and pinned sections |
| GSAP ScrollTrigger docs | https://gsap.com/docs/v3/Plugins/ScrollTrigger/ | pin, scrub, snap, batch reveal |
| GSAP SplitText, Flip, Observer | https://gsap.com/docs/v3/Plugins/SplitText/ , https://gsap.com/docs/v3/Plugins/Flip/ , https://gsap.com/docs/v3/Plugins/Observer/ | line/word reveals with built-in a11y labels, layout morphs between states |
| Motion examples | https://motion.dev/examples | layout, reorder, number trend, toast stack, scroll-hide header, scramble text, ripple and tilt galleries. Many are Motion+ (paid), see SOURCES |
| Awwwards, education | https://www.awwwards.com/websites/education/ | studio-style education sites; big type, few colours, strong grid |
| Godly (now redirects to Recent) | https://godly.website/ , https://recent.design/ | interface and motion filters; minimal, dense UI shots |
| Land-book, education | https://land-book.com/?category=education | course landing structures: hero, outcomes, syllabus, testimonials, pricing |
| Framer Marketplace, education | https://www.framer.com/marketplace/templates/categories/education/ | course and academy templates (for example Online Course, SkillClass): editorial serif hero, course cards with progress, sticky enrol CTA |
| Codrops demos hub | https://tympanus.net/codrops/demos/ | scroll-driven type trails, page transitions with GSAP and React Router, cursor lens and trail effects |
| Aceternity UI | https://ui.aceternity.com/components | card spotlight, 3D card, glowing effect, sticky scroll reveal, floating navbar, magnetic button, terminal, stateful button |
| Magic UI | https://magicui.design/docs/components | magic card, border beam, number ticker, ripple button, blur fade, text animate, dock, animated list |
| React Bits | https://reactbits.dev/ | click spark, magnet, glare hover, star border, target cursor, gradual blur, text animations |
| shadcn blocks | https://ui.shadcn.com/blocks | dashboard, sidebar and login layouts in the same primitives we already use |
| Mobbin | https://mobbin.com/ | pending owner sign-in |

## Patterns by page area

Effect names in **bold** match the interaction catalogue in REDESIGN_PLAN.md section 3.

### Home hero

- **Split-text headline reveal** by line, not by letter, so screen readers get one string (GSAP SplitText `aria` handling). Source: GSAP SplitText docs.
- **Live terminal typing** of a short Python program beside the headline; output appears line by line. We already have `terminal-window`. Source: Aceternity terminal, our Home.
- **Pointer-reactive glyph field** behind the hero (existing `glyph-field.tsx`), dimmed under text. Source: Codrops cursor demos.
- **Scramble text** on one keyword ("Python", "loops") on load, settles in under 600ms. Source: Motion scramble-text examples.
- Editorial big-type hero with one concrete promise and two actions (start, browse courses). Source: Framer education templates, Awwwards education.
- Proof strip under the hero: learners, lessons, exercises, all as **number tickers** that run once when in view. Source: Magic UI number-ticker.

### Course picker cards (three courses)

- **Pointer-follow spotlight border** that shows where the pointer is; static border on touch. Source: Aceternity card-spotlight, Magic UI magic-card.
- **Slight 3D tilt** (max 4 degrees) on fine pointers only. Source: Aceternity 3D card, Motion react-gallery-tilt.
- Course as a **step on a path**: three cards joined by a line that draws as you scroll (Foundations, Practical, In Depth). Source: GSAP ScrollTrigger scrub.
- Locked state shown as text and icon ("Finish Foundations to unlock"), never colour alone.
- Bento layout: one large card for the learner's current course, two smaller cards. Source: Magic UI bento-grid, Land-book course pages.

### Course and module pages

- **Sticky scroll reveal**: module list on the left stays pinned while the right column shows the selected module's lessons. Source: Aceternity sticky-scroll-reveal.
- **Shared element transition** from course card to course header (View Transitions API, Motion layout fallback). Source: Motion shared-layout-animation, Codrops page transitions.
- Server-rendered progress bar per module (existing `Progress`), a ring for the whole course.
- Syllabus as a numbered list with lesson kind chips (read, Lab, quiz). Source: Framer and Land-book course templates.

### Lesson reader

- **Reading progress bar** under the header. Source: GSAP ScrollTrigger scrub.
- **Code block that highlights the line being explained** as its paragraph scrolls into view. Source: Aceternity sticky-scroll, GSAP ScrollTrigger toggleClass.
- Narrow reading column (about 68ch) with a right rail for "In this lesson" and key terms. Source: Awwwards editorial sites.
- Callouts use family tints (tip warning, concept highlight, note info). Existing rule.

### Code Lab (editor and terminal)

- Split view: task on the left, editor top right, terminal bottom right; sizes fixed, never animated. Source: shadcn blocks layout, our Playground rule.
- **Stateful Run button**: idle, Running (spinner), Finished; width fixed so the layout does not jump. Source: Aceternity stateful-button.
- **Pass**: check mark draws in the result card, one success pulse on the card border. **Fail**: short horizontal shake of the result card only. Source: Motion, REDESIGN_PLAN rule.
- Checks list ("prints 3 lines", "uses a for loop") that ticks one by one. Source: Magic UI animated-list.
- Hints behind a disclosure, revealing one at a time.

### Quiz feedback

- Option press feedback (scale 0.98 on press), selected state with border and check icon, not colour only.
- Reveal after finalization: correct option tints success, chosen wrong option tints danger, explanation slides down. Source: Magic UI blur-fade.
- Order-lines question with drag (Motion Reorder) plus up and down buttons for keyboard. Source: Motion reorder examples.

### Leaderboard with seasons

- **Rows animate to new positions** (Motion layout), own row highlighted and pinned at the bottom when off screen. Source: Motion react-animate-view-reorder.
- Season header with a countdown and a thin progress bar of the season (4 months). Source: general game UI.
- Tabs for season and all time, with a sliding active indicator (Motion layoutId). Source: Motion layout-anchor.

### XP and level moments

- **Counter roll-up** on XP gain (number trend). Source: Motion number-trend, Magic UI number-ticker.
- Level ring that fills, then a short burst of small shapes from the ring on level up. Candidate only for R2; no sparkle shapes and no burst in these mockups.
- **Toast stack** for "+20 XP" and "Season rank up". Source: Motion toast-stack.

### Navigation (desktop and mobile)

- **Scroll-hide header** that returns on scroll up (existing `nav-scroll-hide`). Source: Motion scroll-hide-header.
- Floating pill navbar on marketing pages, full bar in the app. Source: Aceternity floating-navbar.
- Active tab underline that slides between items (Motion layoutId).
- Mobile: bottom tab bar for Courses, Lab, Quiz, Leaderboard, plus a menu sheet for the rest; 44px targets. Source: Magic UI dock (adapted to a plain bar).

### Pointer and click effects

- **Spotlight**: radial tint following the pointer inside a card (primary-subtle). Fine pointers only.
- **Tilt**: perspective rotate up to 4 degrees, resets on leave.
- **Magnetic**: button moves up to 6px toward the pointer. Source candidates: Aceternity magnetic-button, React Bits magnet. No code copied.
- **Ripple**: circle grows from the click point inside the button, 400ms. Source: Magic UI ripple-button.
- Click bursts are rejected for R1: they risk resembling the prohibited sparkle glyph and add distraction near Run.
- Rejected: custom cursors (splash, blob, target cursor) hide the real cursor and hurt usability; WebGL shaders (cost, battery).

## Mobbin (pending)

No authenticated Mobbin session was available during this review; public landing page only. Flows to study once signed in: onboarding, course overview, lesson player, quiz feedback, leaderboard, profile, empty states, mobile nav. Mobbin content stays reference only and is not copied into the repository.
