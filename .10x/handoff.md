# Handoff

## Current: architect/SDE to QA
- Read `docs/adr/0001-catppuccin-theme-tokens.md` and `.10x/decisions/sde/catppuccin-theme.md`.
- Review lesson views in Latte and Mocha; mechanical hue mapping may have merged colours that a lesson used to tell things apart (emerald vs green, rose vs red, violet vs purple).
- Run `pnpm test:a11y`; Latte colour-contrast findings are an accepted consequence of ADR 0001 and need an explicit, documented exclusion rather than a fix.

## History
- (none)