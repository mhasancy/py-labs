# ADR-0002: PyLabs colours in a Catppuccin-style token structure

**Status:** Superseded by [ADR-0003](0003-uniform-ui-tokens.md)
**Date:** 2026-10-10
**Feature:** catppuccin-theme
**Decided by:** project owner, with Claude Code (Opus 5.5)
**Supersedes in part:** [ADR-0001](0001-catppuccin-theme-tokens.md)

## Context

ADR-0001 replaced the site's colours with Catppuccin Latte and Mocha. After
seeing it, the owner clarified the intent: keep the colours, gradient background
and fonts the site already had, and take from Catppuccin only its style guide's
way of organising colour (named slots with a stated use), as a standard that AI
agents follow, with nothing hardcoded.

## Decision

1. Keep ADR-0001's structure: palette slots, then roles, in
   `src/app/globals.css`; the Tailwind default palette removed; components use
   role or `ctp-*` utilities; guard tests.
2. Slot names stay Catppuccin's (`base`, `mantle`, `crust`, `surface0-2`,
   `overlay0-2`, `subtext0-1`, `text`, and the accents in use). Slot **values**
   are the site's original colours: the slate/ocean-cyan light theme and the
   cyber-dark theme. Accent slots hold the Tailwind step the lessons used (600
   in light, 400 in dark). `rosewater`, `flamingo` and `maroon` are dropped as
   unused.
3. Four PyLabs slots are added because the original design needs them:
   `paper` (white / translucent raised surface) and `good`, `warn`, `bad`
   (status colours dark enough for small text in light mode).
4. Editor colours return to the Python documentation's Pygments palette, as
   `--syn-*` tokens per theme with one rule set.
5. Roles return to the original assignments (cyan primary, primary-coloured
   selection and cursor, the two-glow dot-grid background per theme).
6. The contrast test returns to WCAG AA 4.5:1 for every text role in both
   themes.
7. The standard for agents lives in `docs/DESIGN_SYSTEM.md` ("Rules for
   agents") with a short binding summary in `AGENTS.md`.

## Alternatives considered

| Alternative | Pros | Cons | Why not |
|---|---|---|---|
| Keep Catppuccin Latte/Mocha values (ADR-0001) | Recognisable palette | Not the site's look; Latte text below AA | Owner wants the original colours |
| Revert the whole retheme commit | Exact original pixels | Brings back 6,176 hardcoded classes and 1,420 `dark:` pairs; no standard for agents | Loses the token system |
| Rename slots away from `ctp-` | Names would not suggest Catppuccin values | Second rewrite of 89 files for a prefix | Churn without benefit; the header comment and design doc state that values are PyLabs' own |

## Consequences

### Positive
- The site looks as it did; colour is still written in one place.
- AA contrast for text roles is restored and measured.
- Agents have one table that says which token to use where.

### Negative
- `ctp-` slot names hold non-Catppuccin values, which can mislead a reader who
  skips the comment.
- Not pixel-identical to before ADR-0001: each Tailwind hue now has one colour
  per theme, so shade steps (500 backgrounds vs 600 text) and hues that shared a
  slot (emerald/green, rose/red, violet/purple, amber/yellow) render the same;
  lesson cyan uses the brand cyan; faint black code wells became `bg-code-bg`.

### Risks
- Only the home page and one lesson were checked by eye in each theme.
- `pnpm test:a11y`, `pnpm test:visual` and the build gates were not run.