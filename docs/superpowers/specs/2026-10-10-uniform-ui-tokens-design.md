# Uniform UI tokens: design

**Date:** 2026-10-10
**Branch:** `feat/catppuccin-theme`
**Status:** Draft for owner review. No code has been changed for this spec.

## Goal

Every page uses the same colour for the same meaning, from one small set of named tokens. The site keeps its current look (background, gradient, brand cyan, fonts). Code text uses Catppuccin colours.

This replaces the two earlier passes on this branch (ADR 0001 and ADR 0002), which tokenised colour but kept one slot per Tailwind hue and did not make meaning uniform.

## What the owner decided

- The site UI uses its own colours, not Catppuccin's values.
- Tokens follow shadcn naming.
- No duplicates: one colour family per meaning, uniform everywhere.
- Shades and tints are needed, as a small fixed set of steps.
- Code text is Catppuccin Latte in light and Mocha in dark. Code backgrounds stay the site's own and follow the site's light/dark mode.
- The nav keeps its single light/dark toggle. No code-theme chooser.
- Type and spacing: exact-equivalent merges only in this pass, plus written rules.

## Starting point (measured)

Counted in `src` at commit `de3f9cd`, before any migration. Swatches are in `docs/colour-inventory.html`.

- 421 distinct colour-and-opacity combinations; 131 are used once or twice.
- Three greens, yellows and reds do the same job: raw Tailwind hues in lessons, and `good` / `warn` / `bad` in the UI kit.
- Tint fills use seven opacities and tint borders six. `border-border` appears at four opacities, `bg-bg-subtle` at five.
- 23 text sizes, of which 322 uses are arbitrary pixel copies of existing sizes.

## Tokens

38 colour tokens. Components may use these and nothing else for colour. (The design review said 37; one opaque surface token, `popover`, is added below for a reason given there.)

### Families: 6 families x 5 steps = 30

| Step | Utility example | Job |
|---|---|---|
| `X` | `bg-success` | Solid fill: filled badges, dots, progress bars, primary buttons |
| `X-foreground` | `text-success-foreground` | Text and icons on the solid fill |
| `X-text` | `text-success-text` | Coloured text and icons on a page, card or tint |
| `X-subtle` | `bg-success-subtle` | Tint fill: callouts, soft badges, selected rows |
| `X-border` | `border-success-border` | Border of a tinted or outlined element |

| Family | Meaning | Replaces |
|---|---|---|
| `primary` | Actions, links, the main idea, brand | `primary`, cyan |
| `success` | Correct, passed, output, "do this" | emerald, green, lime, teal, `good` |
| `warning` | Caution, tips that prevent mistakes | amber, yellow, orange, `warn` |
| `danger` | Errors, failed, "avoid this", destructive actions | rose, red, `bad`, `destructive` |
| `highlight` | Concepts and a second emphasis beside primary | violet, purple, fuchsia, pink |
| `info` | Neutral notes and a third category | sky, blue, indigo |

The violet family is `highlight` because shadcn already uses `accent` for hovered menu surfaces.

Values. Solids and dark values are the shades the site uses now. `X-text` in light is the shade that reaches 4.5:1 on white.

| Family | Light solid | Light text | Dark solid and text | Foreground (light / dark) |
|---|---|---|---|---|
| `primary` | `#0b6a83` | `#0b6a83` | `#22d3ee` | `#ffffff` / `#05050a` |
| `success` | `#059669` | `#05664a` | `#34d399` | `#ffffff` / `#05050a` |
| `warning` | `#d97706` | `#964307` | `#fbbf24` | `#ffffff` / `#05050a` |
| `danger` | `#e11d48` | `#b3123a` | `#fb7185` | `#ffffff` / `#05050a` |
| `highlight` | `#7c3aed` | `#7c3aed` | `#a78bfa` | `#ffffff` / `#05050a` |
| `info` | `#0284c7` | `#0369a1` | `#38bdf8` | `#ffffff` / `#05050a` |

`X-subtle` is the solid at 10% and `X-border` is the solid at 30%, in both themes. Those are the most common fill and border strengths today (441 and 332 uses).

### Neutrals: 8

| Token | Light | Dark | Job |
|---|---|---|---|
| `background` | `#f8fafc` | `#05050a` | Page |
| `muted` | `#f1f5f9` | `#0c0c16` | Inset areas, table heads, code wells, secondary buttons |
| `card` | `#ffffff` | `#12121c` at 78% | Cards and raised panels |
| `popover` | `#ffffff` | `#0d0d18` | Opaque surfaces: inputs, dialogs, menus, terminal |
| `border` | `#e2e8f0` | white at 14% | Borders and dividers |
| `border-subtle` | `border` at 60% | `border` at 60% | Hairlines inside a card |
| `foreground` | `#0f172a` | `#f4f4f5` | Body text and headings |
| `muted-foreground` | `#526174` | `#a1a1aa` | Secondary text, labels, captions |

`popover` exists because the dark `card` is translucent, and inputs, dialogs and the terminal must be opaque. It replaces today's three near-identical tokens `input-bg`, `panel-bg` and `terminal-bg`. `code-bg` merges into `muted`.

### Not counted as tokens

- shadcn aliases that its primitives require (`secondary`, `accent`, `destructive`, `input`, `ring`, `sidebar-*`, `chart-*`). They point at the 38 and are not for use in app code.
- `scrim`, the dimmer behind a dialog.
- `--syn-*`, the code text colours (next section).

## Code text

One set of `--syn-*` tokens, Catppuccin Latte under `:root` and Mocha under `.dark`, assigned per the Catppuccin style guide's code-editor table:

| Element | Catppuccin colour |
|---|---|
| Plain text | Text |
| Keywords | Mauve |
| Strings | Green |
| Numbers, constants | Peach |
| Comments, punctuation | Overlay 2 |
| Operators | Sky |
| Functions | Blue |
| Built-ins | Red |
| Decorators | Yellow |
| Line numbers | Overlay 1 |
| Cursor | Rosewater |

Backgrounds are not Catppuccin: the editor and code blocks use `muted`, the terminal uses `popover`.

Applies to the CodeMirror theme, `python-code.tsx`, `terminal-typing.tsx`, `search-typewriter.tsx`, and code that lesson views colour by hand. Hand-coloured code in lessons moves from family classes to `text-syn-*` utilities so that code looks the same everywhere.

Known cost: Latte Green (strings) is about 3:1 and Latte Yellow about 2.3:1 on a light background. This is accepted as part of choosing Latte.

## Migration

One script, run against the original classes (restored from `de3f9cd` for the files it touches), with this mapping:

| Today | Becomes |
|---|---|
| Any text shade of a hue, either theme | `text-X-text` |
| Solid background of a hue | `bg-X` |
| Background of a hue at 25% opacity or less | `bg-X-subtle` |
| Background of a hue above 25% | `bg-X` |
| Any border or ring of a hue | `border-X-border` / `ring-X-border` |
| `text-white` on a solid fill | `text-X-foreground` of that fill |
| `good` / `warn` / `bad` / `destructive` | `success` / `warning` / `danger` |
| `fg`, `muted-fg`, `bg-subtle`, `bg` | `foreground`, `muted-foreground`, `muted`, `background` |
| Neutral tokens with an opacity (`border/70`, `text-muted-fg/40`, `bg-card/90`) | The plain token; `border` below 100% becomes `border-subtle` |
| `dark:` colour overrides | Removed |
| Raw slate, zinc, gray | The matching neutral token |
| Faint black washes used as code wells | `bg-muted` |

Gradients (`from-`, `to-`, `via-`) map to the family's `subtle` or solid by the same opacity rule.

## Type and spacing

Exact-equivalent merges only. Nothing visibly moves.

- `text-[11px]` becomes `text-2xs`; `text-[10px]` becomes `text-3xs` (322 uses).
- One-off arbitrary letter-spacing values that equal a named step become that step.

Written into `docs/DESIGN_SYSTEM.md` as the scale for new work, not applied to existing pages in this pass:

| Thing | Scale |
|---|---|
| Text size | `3xs`, `2xs`, `xs`, `sm`, `base`, `lg`, `xl`, `2xl`, `3xl`, `4xl` |
| Weight | medium, semibold, bold |
| Letter spacing | tight (headings), normal, wider (small caps labels) |
| Line height | default, snug (headings), relaxed (prose) |
| Spacing | 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 12 |
| Radius | `md` tags, `lg` controls and code, `xl` cards, `2xl` sections, `full` pills |
| Shadow | none, `xs`, `card` |

## Enforcement

`tests/theme-tokens.test.ts` is extended to fail on:

- A colour utility whose name is not one of the 38 tokens, a `syn-*` token, or `scrim`.
- An opacity modifier on a colour token (`bg-primary/10`, `border-border/70`). `scrim` is the only exception.
- Hex, `rgb()`, `hsl()` or `oklch()` literals outside the existing four-file allowlist.
- Arbitrary text sizes (`text-[11px]`).
- Any `dark:` colour utility.

`tests/accessibility-tokens.test.ts` measures every `X-text`, `foreground` and `muted-foreground` at 4.5:1 on `background`, `muted` and `card`, and `X-foreground` on `X` at 3:1, in both themes. Syntax tokens are excluded, per the cost noted above.

## Documentation

- `docs/DESIGN_SYSTEM.md`: rules for agents, the token tables above, and the type and spacing scales.
- `AGENTS.md` and `CLAUDE.md`: the short binding summary, updated to the new names.
- `docs/adr/0003-uniform-ui-tokens.md`, superseding ADR 0001 and ADR 0002.
- `docs/AGENT_LOG.md` and `docs/TESTING_EVIDENCE.md` as usual.

## What will look different

- Tints that were not 10% get slightly stronger or lighter; borders that were not 30% move to 30%.
- Coloured text in light mode becomes one shade per family; some green, amber and sky labels get darker.
- Light-mode solid fills move from the 500 to the 600 step, slightly darker, so white text on them is more readable.
- Red and rose become one colour, as do violet and purple, and sky, blue and indigo. A lesson that used two of these to tell things apart will show one.
- Faded neutrals lose their fade: muted text at 40% becomes full-strength muted text, and translucent cards become the standard card.
- Syntax colours change everywhere code appears.

## Out of scope

- Shared lesson components (Callout, Step, Compare).
- Radius, spacing and shadow merges that move pixels.
- A 14px minimum text size, and the overuse of bold.
- Any change to the nav or a code-theme chooser.

## Verification

- `pnpm typecheck`, `pnpm lint --max-warnings=0`, `pnpm test`.
- Before and after screenshots, both themes: home, dashboard, course, playground, one reference page, and six lessons chosen from those with the most hues.
- `pnpm test:a11y`.
- Results recorded in `docs/TESTING_EVIDENCE.md` with what was and was not run.

## Risks

- Lessons that relied on merged hues to distinguish items lose that distinction. The screenshot sample will not catch every case across 61 views.
- Removing fades from neutrals can make secondary text or hairlines heavier than intended in places.
- The opacity ban is strict. If a real need for a second tint strength appears, it becomes a new named step rather than an opacity.
