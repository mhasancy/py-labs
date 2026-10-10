# ADR-0003: Uniform UI tokens

**Status:** Accepted
**Date:** 2026-10-10
**Feature:** catppuccin-theme
**Decided by:** project owner, with Claude Code (Opus 5.5)
**Supersedes:** [ADR-0001](0001-catppuccin-theme-tokens.md), [ADR-0002](0002-own-colours-in-catppuccin-structure.md)
**Spec:** [docs/superpowers/specs/2026-10-10-uniform-ui-tokens-design.md](../superpowers/specs/2026-10-10-uniform-ui-tokens-design.md)

## Context

ADR-0001 and ADR-0002 moved colour into tokens but kept one slot per Tailwind hue, so the real problem remained: 421 colour-and-opacity combinations, three greens, yellows and reds doing the same job, and twelve recipes for one tinted box. The owner wants one colour per meaning across the whole site, in shadcn style, with the site's existing look kept, and Catppuccin used only for code text.

## Decision

1. 38 colour tokens with shadcn names: six families (`primary`, `success`, `warning`, `danger`, `highlight`, `info`) with five steps each (solid, `-foreground`, `-text`, `-subtle`, `-border`), and eight neutrals.
2. Values are the site's existing colours. Tints are the solid at 10%, borders at 30%, defined once.
3. No opacity modifiers on colour tokens and no `dark:` colour classes; both are test failures.
4. Code text is a separate `--syn-*` set: Catppuccin Latte in light, Mocha in dark, on the site's own backgrounds.
5. The `--ctp-*` slot layer from ADR-0001/0002 is removed. Old names (`good`, `warn`, `bad`, `fg`, `muted-fg`, `bg-subtle`, `code-bg`, `input-bg`, `panel-bg`, `terminal-bg`) are removed.
6. Type and spacing: exact-equivalent merges only; scales documented for new work.

## Alternatives considered

| Alternative | Pros | Cons | Why not |
|---|---|---|---|
| Keep the per-hue slots (ADR-0002) | No further change | Meaning stays inconsistent; opacity drift continues | Does not solve the stated problem |
| Tokens plus shared lesson components in one pass | Consistent meaning, not just colour | Rewrites 61 lesson views; weeks of visual review | Deferred; tokens first |
| Keep two shades per status (bright for lessons, dark for text) | Closer to today's pixels | Duplicates, which the owner ruled out | One family per meaning |

## Consequences

### Positive
- 421 combinations become 38 tokens; the same meaning is the same colour everywhere.
- Text tokens are measured at 4.5:1 in both themes.
- Drift is blocked by tests, not by convention.

### Negative
- Visible changes: tints and borders normalise to 10% and 30%; faded neutrals lose their fade; red/rose, violet/purple and sky/blue/indigo merge; light-mode solids are one step darker; syntax colours change.
- Latte green and yellow code text are below 4.5:1 on light backgrounds.
- Dark input borders use the standard border (white 14%) instead of the previous stronger 20%.

### Risks
- A lesson that used two merged hues to tell things apart now shows one. Only a sample of pages was checked by eye.
- The mapping from faded borders is a judgement: 70% and above became `border`, below became `border-subtle`.