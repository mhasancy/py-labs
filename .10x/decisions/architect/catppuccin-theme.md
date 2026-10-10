# catppuccin-theme: architecture

Decision record: [`docs/adr/0001-catppuccin-theme-tokens.md`](../../../docs/adr/0001-catppuccin-theme-tokens.md)
(ADRs live in `docs/adr/` per the project `CLAUDE.md`, not `.10x/adrs/`).

- **Boundary:** `src/app/globals.css` owns every colour value (`--ctp-*`) and every role.
- **Interface to components:** role utilities and `ctp-*` palette utilities only.
- **Flavour switch:** `.dark` on `<html>` swaps the palette; roles re-resolve.
- **Guard:** `tests/theme-tokens.test.ts`, `tests/accessibility-tokens.test.ts`.
- **Failure mode:** an undefined colour utility emits no CSS (element looks unstyled) and the guard test fails.