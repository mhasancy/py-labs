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
- [ ] Owner pick (owner action).

## Limitations found

- Mobbin skipped (owner); x.ai and Codrops refused the headless capture.
- The full five-width checker still lists kit-internal findings on tablet widths (a moment's cover 9 to 10px under a ground change, the rolling-figure strips counted as cut text, a pinned moment's gap at 1024x768). The finish gate (1440, 390 and the 320 walk) passes on all three Homes; one waiver is recorded in `.taste-skill/waivers.json` (local, not committed).
- The Labs fetch Pyodide and the fonts from CDNs, so they need a network connection. Production self-hosts both.
- No screen reader, real-device or hosted check was run.
