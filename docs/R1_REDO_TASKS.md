# R1 redo tasks, 2026-11-13

Owner request (2026-11-13): reimplement REDESIGN_PLAN R1 from the ground up with the installed skills, plugins and MCP servers; replace the previous R1 set; skip Mobbin (public sources only). Brief: a visually striking, deeply interactive, award-level site with clear hierarchy, micro-animations and smooth scroll transitions; any suitable tool (GSAP, Three.js, Motion) may be used. The directions must carry every later phase (P, X and R), not only Home and the Lab.

Tools: taste-skill `design-taste-frontend` (kit, dealers, checker, gate), `frontend-design` plugin, shadcn MCP (registry search), Context7 MCP (Motion, GSAP, Three.js docs), `playwright-cli` (reference captures, screenshots, Lab runs).

- [x] Write this task list.
- [x] Remove the previous R1 set (`docs/design/`); git history keeps it.
- [x] Read the binding constraints (DESIGN_SYSTEM rules, REDESIGN_PLAN sections 4 and 5) and the taste-skill references the mockups use.
- [x] Research: capture public references with playwright-cli; check component galleries with the shadcn MCP; check library docs and licences with Context7.
- [x] Write `docs/design/moodboard.md` and `docs/design/SOURCES.md`.
- [x] Deal three directions with the taste-skill dealers (hero, palette, type, moments, effect) and map each palette onto the existing token names.
- [x] Build each direction as a clickable Home and a working lesson Lab in `docs/design/mockups/`, plus a gallery page.
- [x] Check each Home with the taste-skill checker, layout check, perf check and gate; check every page with axe in both themes at desktop and phone, with reduced motion at phone.
- [x] Write `docs/design/directions.md`.
- [x] Update REDESIGN_PLAN (R1 open until the pick), BRANCH_2_0_TASKS, TESTING_EVIDENCE and AGENT_LOG.
- [x] Commit on `2.0` (`d9b1d61`).
- [x] Owner pick: Run it (2026-11-13).

## Round 2: Run it, the award-level cut (owner, 2026-11-13)

Owner picked Direction 1, Run it, asked to add "The Python courses in numbers", and asked again for a visually stunning, deeply interactive page with micro-animations and smooth scroll transitions (GSAP, Three.js or Motion as needed). The kit's own taste rules forbid scroll reveals, pinning and smooth scroll, so this cut goes beyond the kit by the owner's brief; the kit-gated Home stays as the baseline.

- [x] Vendor pinned GSAP (ScrollTrigger, SplitText, Flip), three.js and Lenis into `docs/design/mockups/vendor/` with licences.
- [x] Build `run-it.html`: Three.js particle hero with a self-running Lab window, the numbers section, a pinned horizontal course track, a scrubbed statement, a pinned Lab story, a live "try it" editor, an interactive order-lines quiz, a season board that reorders, a closing scene.
- [x] Reduced motion, keyboard and touch paths for every interaction; both themes.
- [x] Check: axe both themes and phone, overflow, script errors, WebGL contexts, weight; screenshots.
- [x] Update directions.md, gallery, REDESIGN_PLAN (R1 pick), evidence and log; commit.

## Limitations found

- Mobbin skipped (owner); x.ai and Codrops refused the headless capture.
- The full five-width checker still lists kit-internal findings on tablet widths (a moment's cover 9 to 10px under a ground change, the rolling-figure strips counted as cut text, a pinned moment's gap at 1024x768). The finish gate (1440, 390 and the 320 walk) passes on all three Homes; one waiver is recorded in `.taste-skill/waivers.json` (local, not committed).
- The Labs fetch Pyodide and the fonts from CDNs, so they need a network connection. Production self-hosts both.
- No screen reader, real-device or hosted check was run.
