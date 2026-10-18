# catppuccin-theme: what was built

- `globals.css`: palette + roles, `--color-*: initial`, `--color-ctp-*`, `--color-scrim`; effect literals and the CodeMirror theme moved to palette variables; duplicated `.dark` effect rules removed.
- Codemod (one-off, not kept in the repo): 6,176 default-palette classes in 89 files rewritten; 1,420 `dark:` colour overrides dropped.
- Canvases (`glyph-field.tsx`, turtle drawing in `what-is-python-view.tsx`) read the palette with `getComputedStyle`.
- `terminal-typing.tsx` token colours aligned with the style guide.
- Tests: new `theme-tokens.test.ts`; `accessibility-tokens.test.ts` and two assertions in `feedback-fixes.test.ts` updated to the new structure.

## Deviations / debt
- `bg-black` washes at 40% or less became `bg-code-bg`; heavier ones became `bg-scrim/NN`.
- Pre-existing and untouched: `text-secondary-fg` (4 uses) and `bg-bg-subtle-foreground` (1 use) name colours that are not defined in the theme.
- Not run: `pnpm test:a11y`, `pnpm build:cf`, per-lesson visual review.

## Second pass (ADR 0002)
- Slot values restored to the original PyLabs colours; paper, good, warn, ad slots and --syn-* editor tokens added; osewater, lamingo, maroon removed.
- Original effects restored on tokens (dot-grid glows per theme, primary selection and cursor, glass card).
- Contrast test back to 4.5:1 for all text roles.
