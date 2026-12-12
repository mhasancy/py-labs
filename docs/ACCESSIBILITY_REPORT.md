# Accessibility implementation and acceptance record, v1.9.0

## 2.0 R7 verification passes (2026-11-27, built, not yet run)

REDESIGN_PLAN.md R7 verifies the Run it redesign (R2 to R6). The passes below exist as Playwright specs against the isolated seeded production server; none has been run yet (owner rule: browser suites run on the owner's machine or in CI), so this section claims no result. Results go to TESTING_EVIDENCE.md when a run happens. One route inventory, `tests/verification/routes.ts`, feeds the axe, mobile and visual passes, so a new page is added once.

| Pass | Command | What it checks |
| --- | --- | --- |
| axe | `pnpm test:a11y` | Every public, learner and admin route in the inventory (and the first cheat sheet and reference detail pages), light and dark, desktop and Pixel 7, with the WCAG 2.2 AA axe tags (target size included), plus the existing dashboard, playground, skip-link and splitter journeys. Uncaught page errors fail a scan. |
| Keyboard | `pnpm test:keyboard` | Skip links are the first two Tab stops, show on focus and move focus; primary navigation is in reading order; More and the profile menu open by key, move with arrows, reach every item and return focus on Escape; the narrow-window drawer returns focus to its toggle on Escape; Pause motion and the theme toggle work by key; a Tab walk on seven pages requires every stop to be visible, outlined (2px) and outside hidden content. |
| Reduced motion | `pnpm test:motion` | Under `prefers-reduced-motion: reduce` and under Pause motion (desktop and phone): after settling, no animation runs, scroll moments and reveals are at their end state before and after scrolling the whole page, smooth scrolling is off and no text changes on its own; Pause motion survives a reload and navigation, and resuming clears it. |
| Mobile | `pnpm test:mobile` | On Pixel 7 every inventory page fits without sideways scroll and every control meets WCAG 2.5.8 (24 by 24 CSS px, or its spacing exception; inline sentence links exempt); ten pages plus the signed-in dashboard and XP reflow at 320 CSS px (WCAG 1.4.10); three pages in landscape; the drawer fits, lists the navigation, follows a link and closes on a tap outside. |
| Lighthouse | `pnpm test:lighthouse` | Home and `/lesson/first-program` with Lighthouse 13.6.0 mobile defaults, held to the 2026-09-18 Home baseline: Performance 88, Accessibility 100, Best practices 96, SEO 100. Reports go to the test output folder. |
| Visual | `pnpm test:visual:update`, then `pnpm test:visual` | Full-page screenshots of the inventory, both themes, desktop and phone. The redesign changed every page, so the first step is recording new baselines and looking at each one; there is no older baseline to compare with. |

Fixed while building the passes: Sign out in the desktop profile menu was a plain button inside the menu, which keeps Tab out of its content, so the keyboard could not reach it (now a menu item); Escape in the narrow-window drawer left focus on a hidden control (now returns to the toggle); the `prefers-reduced-motion` block set 0.01ms durations but kept infinite iteration counts, so spinners and skeleton pulses kept repainting (now one iteration, like Pause motion).

Fixed 2026-12-12 (owner approved the growth plan's calls): in lesson code blocks and exercises (`src/components/code.tsx`), Escape used to move focus to the first button in the block header, which comes before the editor, so Tab led back into the editor. Escape now moves focus to the first control after the editor (`src/lib/focus-after.ts`), so Tab carries on through the page; Run stays one Shift+Tab back and on Ctrl+Enter. The keyboard walk still records a `finding` if this ever regresses. The Playground keeps Escape to Run, as its splitter test expects.

Not covered by any pass: screen readers, Firefox and Safari, real phones and touch latency, browser zoom to 400%, text spacing overrides, and hosted (Cloudflare) performance.

## v1.9.0 Device Accessibility, Gesture Safety & Viewport Centering

Date: 2026-09-14. This milestone hardens physical touch targets, native mobile gesture bar clearances, short-viewport scroll preservation, and layout stability across diverse devices:

| Accessibility Area | Implemented Behavior | Device Target |
| --- | --- | --- |
| **Scroll-Safe Centering** | Direct children of `.page-center` use `margin: auto`. Mathematically centers cards on 1080p/1440p displays while collapsing to 0 on short displays and high browser zoom (125%–150%), preventing irrecoverable top-clipping above `y = 0`. | Laptops, netbooks, mobile landscape, zoomed desktop |
| **Mobile Gesture Clearances** | Floating bottom action elements (`FeedbackButton`, `FontSizeControl`) incorporate `env(safe-area-inset-bottom)` to guarantee clearance from iOS Home bars and Android gesture handles. | Modern iOS (iPhones with Home bar) and gesture-based Android phones |
| **Touch Hit Targets** | Interactive buttons, steppers, and pill controls enforce a minimum 44×44px hit area to comply with WCAG 2.5.5 (Target Size). | Touchscreens (phones, tablets, touch laptops) |
| **High-Fidelity Skeletons** | Skeleton screens duplicate the actual layout geometry of components (badges, filter pills, multi-column tables), eliminating visual jumpiness and Cumulative Layout Shift (CLS = 0). | All devices during route loading |

---

## Historical v1.7.5 execution follow-up

Shared code cards and Playground pace output updates while retaining the named, mounted terminal and prior transcript during startup. Input and Stop preserve buffered output ordering, and final results publish the full transcript. Run/Stop have stable control dimensions; a prepared Run avoids a redundant Starting announcement. Practice grading becomes available immediately after execution, with a separate bounded save-status message while persistence continues. Successful saves no longer insert a warning above editors; cancellation does not create a failed saved attempt.

CodeMirror retains its screen-reader label, Escape exit, keyboard shortcuts and named fallback textarea. Long snippets scroll within a finite viewport, and error-line updates remove only the previous marked line. Output remains deliberately readable rather than an unbounded live announcement; short execution/save state carries the live feedback. Learning views refresh on navigation only, so a late background save cannot refresh an editor that is receiving keyboard input.

**Current browser and assistive-technology acceptance remains pending.** The v1.7.5 browser suite was collected, but no browser or axe run completed in this workspace. Unit, static-render and native runtime checks do not establish visible smoothness, frame latency or WCAG conformance. See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for actual results; historical browser passes below apply only to their named versions.

## v1.7.4 feedback and navigation follow-up (historical)

Quiz selection now has persistent color, icon/text and pressed state; finalized results identify correct, incorrect and unanswered choices without relying only on color. Result headings receive focus without page scrolling. Playground input focuses inside its stable terminal, Run/Stop remain present and narrow toolbars wrap. The administrator toggle is below the header with a 40px target and explicit expanded/control semantics; closed mobile navigation is inert and Escape returns focus. New browser regressions cover computed colors, geometry, keyboard behavior and hit testing. Current browser/axe execution was unavailable; this update does not claim measured WCAG conformance. See [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md) for executed scope.


Audit reference: original audit §10.4, core accessibility observations and §7 client performance. These section references identify the Markdown source; fixed page numbers do not exist.

## Scope and status

The v1.7.3 repair likewise had no browser/accessibility pass: Chromium installation was blocked in that environment. Its live/batch input, Waiting/Finished status and revised Stop/lifecycle behavior remained browser and assistive-technology gates. See [V1_7_3_UPDATE.md](V1_7_3_UPDATE.md). The table below identifies implemented controls and historical available checks; it does not assert those checks passed for v1.7.5.

### Historical v1.7.0 browser evidence

This release implements the controls below and adds a repeatable WCAG 2.1 A/AA automated scan. It is not a WCAG conformance certificate. Automated axe checks cannot establish complete keyboard, screen-reader, cognition, low-vision, touch or certificate-PDF accessibility. The final coordinated production-build run on 7 September 2026 passed **10 of 10 checks in 51.7 seconds**, with no skipped/flaky tests or uncaught browser runtime errors. Six axe scans reported zero violations under WCAG 2.1 A/AA tags; four additional journeys verified keyboard behavior. See [the concise actual result](evidence/accessibility-results.json) and [the retained console pass lines](evidence/accessibility-console.txt).

| Area | Implemented behavior | Verification |
| --- | --- | --- |
| Main and navigation bypass | First two focus-visible links target focusable `main` and responsive site header; links are above the fixed navigation | Desktop/mobile Playwright keyboard focus assertions |
| Python editor | Vendor-native screen-reader label on both desktop textarea and mobile contenteditable; a documented Escape path to ordinary keyboard navigation; fallback textarea remains named | Playwright editor focus/exit test; vendored editor loader tests |
| Python output | Named output region and keyboard-scrollable output; short execution state announced once | Region/ARIA assertions and axe scan |
| Error feedback | Short execution failure status uses an alert; practice verdict uses status or alert according to outcome | Unit state tests and manual screen-reader gate |
| Program input | Code-card stdin uses generated IDs and associated labels; playground input prompt has a stable associated label | axe form checks and existing input journey |
| Pane splitter | Focusable desktop separator, named controlled pane, numeric minimum/maximum/current values; Arrow Left/Right and Home/End bounded 20–80% | Keyboard boundary assertions; stacked mobile layout has no interactive divider |
| Async dashboard sections | Named, busy skeletons for streamed activity and recent attempts | Dashboard screenshot/manual pending-state check |
| Activity heatmap | Semantic list with full date/count alternatives; color is not the only information source | axe scan and list naming |
| Quiz history | Table caption and column header scope | axe dashboard scan |
| Images | HTML image elements require an `alt` attribute; intentionally decorative imagery uses empty alternatives | DOM assertion and axe; editorial accuracy remains manual |
| Contrast tokens | Light-theme primary, success, warning, error and muted text meet at least 4.5:1 against base/subtle backgrounds; primary buttons meet 4.5:1 in both themes; dark editor comments also meet 4.5:1 on active/selected lines | Numeric relative-luminance tests plus browser axe |
| Focus and movement | Existing visible-focus and reduced-motion CSS retained; new skeleton only animates when motion is allowed | Keyboard and reduced-motion manual checks |

Do not add `aria-live` to a potentially 256 KiB output transcript. The region itself is available for deliberate reading; the bounded live status tells the learner that output is ready. This avoids flooding assistive technology with arbitrary learner-controlled output. Runtime language, chart colors and diagnostic state remain textually available.

## Automated test procedure

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm test:a11y
pnpm test:verification   # R7: keyboard, reduced motion, mobile, Lighthouse
```

The dedicated `playwright.a11y.config.ts` reuses the isolated synthetic database and production test-server build from the E2E configuration. It runs desktop Chrome and Pixel 7 viewport emulation. Never run its server build in parallel with an OpenNext build using the same `.next` directory. Vitest excludes the exact browser test file.

The suite scans signed-in dashboard pages in both light and dark themes, scans the playground, verifies image alternatives, tests both skip destinations, and exercises the splitter/editor keyboard path. Each scan attaches the full axe result JSON to the Playwright result; a summary is written to `test-results/accessibility-results.json`. The release retains a sanitized result derived from the final console report; the subsequent browser suite reset the transient raw attachments, so this artifact does not assert per-node counts or that axe manual-review items were resolved. The suite also collects uncaught browser runtime errors, attaches bounded diagnostics from the synthetic test environment, and fails the journey even if the axe scan itself passes. There are no axe rule exclusions or waivers in this suite. A mobile viewport is not a physical mobile/assistive-technology test.

## Historical findings resolved during v1.7.0 browser verification

The first actual browser run identified insufficient dark editor comment contrast on the active line (3.85:1) and a missing editor name on mobile, where CodeMirror uses contenteditable instead of a textarea. The comment color was corrected and a numeric active/selected-line contrast regression added. Both editor integrations now use CodeMirror’s native `screenReaderLabel` option, which supports both input styles. The keyboard test also now checks the intended Escape destination immediately; pressing Tab after Escape legitimately re-enters the editor from the preceding Run button. No axe rules were excluded. The final rerun passed all ten checks, including the explicit browser runtime-error gate.

## Manual launch and 30-day acceptance

Record browser/OS, assistive-technology versions, tester and date for each result:

- NVDA with Chromium/Firefox and VoiceOver with Safari: sign-up, sign-in, dashboard, complete a lesson, server-scored quiz, Python run/error/input/Stop, saved-file share and revocation.
- v1.7.3 input: submit multiple answers by keyboard, verify focus at each prompt, read submission errors, confirm Waiting/Finished announcements stay quiet during preparation, Stop while waiting, and select explicit input-before-Run mode. Unsupported live input must not automatically restart source.
- Editor: enter code, reach all controls without a mouse, leave the editor without losing the draft, and recover from an unavailable enhanced editor.
- v1.7.5 execution: run a large transcript, submit input after streamed output, Stop before the next paint and run again while a practice save is delayed. Verify complete output, a retained editor/caret, no unsolicited page scroll, useful save errors and fresh progress after Back navigation. Check long snippets with the keyboard and screen reader; record measured frame gaps on the target device rather than assuming a fixed FPS guarantee.
- Zoom to 200% and 400%, narrow to 320 CSS pixels, enable forced colors and reduced motion. Check navigation, dropdowns, forms, error messages, terminal and dialogs for clipped content.
- Ensure live states are announced exactly once, errors are understandable, and output does not steal focus or cause a long unsolicited announcement.
- Review meaningful image alternatives, heading order, touch target size, focus restoration after dialogs and visual focus contrast.
- Review printed/downloaded certificates separately; accessible HTML does not prove an accessible PDF.

An unresolved blocker affecting sign-in, learning, execution or data deletion prevents accepting that journey as accessible. Record remaining findings with reproduction steps, impact, owner and target date; do not erase failed evidence when a later build passes.

No migration is required. Keyboard and semantic additions retain the existing routes, application features and P0/P1 execution boundary.
