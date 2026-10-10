# Architect decisions

Existing architecture is owned by `AGENTS.md` and `docs/ARCHITECTURE.md`; it was
not re-derived here. No Discovery Protocol pass was run for the other roles.

## Cross-cutting principles
- Colour comes only from the `--ctp-*` / `--syn-*` tokens in `src/app/globals.css`; slot names are Catppuccin-style, values are PyLabs (ADR 0001, ADR 0002).

## Features
| Slug | Description | Status |
|---|---|---|
| `catppuccin-theme` | Token-only colour system and agent UI rules | Implemented on `feat/catppuccin-theme`, not merged |