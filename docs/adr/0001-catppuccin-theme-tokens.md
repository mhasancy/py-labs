# ADR-0001: Catppuccin theme through two-layer tokens

**Status:** Superseded in part by [ADR-0002](0002-own-colours-in-catppuccin-structure.md): the token structure stands, the Catppuccin colour values and style-guide role assignments do not
**Date:** 2026-10-10
**Feature:** catppuccin-theme
**Decided by:** project owner (flavours, role strictness, approach), with Claude Code (Opus 5.5)

## Context

The site used a custom slate/cyan light theme and a "cyber-dark" theme. Colour
was only partly tokenised: `globals.css` held role variables, but 6,176 classes
across 89 files used the Tailwind default palette directly (`text-emerald-600
dark:text-emerald-400`), plus about 70 hex/rgb literals in components, about 40
in `globals.css`, and a CodeMirror theme copied from Pygments.

The owner asked for the whole site to use only Catppuccin colours, following the
Catppuccin style guide, built with Tailwind, and for colour to come from one
theme rather than from hardcoded values.

## Decision

1. **Flavours:** light is Catppuccin Latte, dark is Catppuccin Mocha. The
   existing `.dark` class toggle is unchanged.
2. **Layer 1, palette:** 26 `--ctp-*` variables in `src/app/globals.css`, Latte
   under `:root`, Mocha under `.dark`. This is the only place a colour value is
   written.
3. **Layer 2, roles:** the existing role variables (`--bg`, `--fg`,
   `--primary`, `--good`, the shadcn contract, …) point at palette variables,
   assigned per the style guide: Base background, Mantle secondary panes,
   Surface 0/1 borders, Text body, Subtext 0 labels, Blue primary/links, Base
   on-accent text, Green/Yellow/Red status, Overlay 2 at 25% selection,
   Rosewater cursor. Editor syntax follows the code-editor table in the guide.
4. **Tailwind:** `--color-*: initial` removes the default palette. Components
   use role utilities (`bg-card`, `text-muted-fg`) or palette utilities
   (`text-ctp-peach`, `bg-ctp-peach/10`) for decorative hues. Opacity tints of a
   palette colour are allowed.
5. **Strictness:** roles follow the guide literally even where Latte misses
   WCAG AA 4.5:1 for text (chosen by the owner).
6. **Enforcement:** `tests/theme-tokens.test.ts` fails on default-palette
   classes, on colour literals outside a four-file allowlist, and on colour
   values in `globals.css` other than palette entries.

## Alternatives considered

| Alternative | Pros | Cons | Why not |
|---|---|---|---|
| Remap the Tailwind default palette names to Catppuccin values | One file changed | Class names lie (`text-emerald-700` means Catppuccin Green); shade ladders need a per-mode mapping; 1,400+ `dark:` overrides stay as dead weight; nothing prevents new hardcoding | Leaves permanent debt in 89 files |
| `@catppuccin/tailwindcss` package | Official class names | New pinned dependency for 52 lines of CSS; same codemod still required | No work saved |
| Darker derived shades for text | Keeps AA with coloured text | Colours are no longer Catppuccin | Owner chose strict palette |
| Strict palette with AA-safe role assignment | Keeps both | Departs from the roles in the guide | Owner chose the guide roles |

## Consequences

### Positive
- One source of truth; a flavour or swatch change is a `globals.css` edit.
- Dark mode needs no per-class overrides: 1,420 `dark:` colour classes removed.
- Hardcoded palette classes generate no CSS and fail a unit test.

### Negative
- Latte text contrast on Base: Green 2.96, Yellow 2.31, Blue 4.34, Subtext 0
  4.37. The previous documented AA guarantee for light-theme text is withdrawn.
  `tests/accessibility-tokens.test.ts` now records the measured Latte floors
  instead of 4.5:1; Mocha is still held to 4.5:1.
- Tailwind shade ladders collapsed to one swatch per hue; several Tailwind hues
  share a Catppuccin colour (emerald/green/lime to Green, rose/red to Red,
  violet/purple to Mauve, cyan to Sapphire, amber/yellow to Yellow).
- Cards and the page are both Base (Latte has no white); separation relies on
  the border and shadow.

### Risks
- `pnpm test:a11y` (axe) has not been run against this change and is expected
  to report colour-contrast findings in Latte.
- Visual review covered the home page and one lesson; the other lesson views
  were converted mechanically and not individually inspected.

## Exceptions

Literals that cannot use a CSS variable or belong to another brand:
`components/google-mark.tsx`, the WhatsApp mark in `components/nav.tsx`,
`app/global-error.tsx` (renders without the stylesheet; Latte values inline),
and the `theme-color` meta in `app/layout.tsx` (Latte and Mocha Base).

## Dependencies

- Tailwind v4 `@theme` namespaces and `color-mix()`.
- Future UI work must use role or `ctp-*` utilities; a new colour means a new
  ADR superseding this one.