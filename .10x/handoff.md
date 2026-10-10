# Handoff

## Current: architect/SDE to QA
- Read `docs/adr/0003-uniform-ui-tokens.md` (supersedes 0001 and 0002) and `docs/DESIGN_SYSTEM.md` (Rules for agents).
- Review lesson views in both themes against the pre-change site (`main`): hues that shared a slot and 500/600 shade steps now render as one colour.
- Run `pnpm test:a11y` and `pnpm test:visual`.

## History
- 2026-10-10: first pass used Catppuccin Latte/Mocha values (ADR 0001); superseded in part the same day.