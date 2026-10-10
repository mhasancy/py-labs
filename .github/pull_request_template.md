## Summary

<!-- What changes and why, in a few sentences. One logical change per pull request. -->

## Linked phase or issue

<!-- e.g. Phase 0, #12, audit finding F0xx, decision D-xx -->

## Checks

CI runs these on every pull request. Tick them once you have run them locally or CI is green.

- [ ] `pnpm cf:types:check`, `pnpm typecheck`, `pnpm lint --max-warnings=0`
- [ ] `pnpm test:coverage:check` (full suite with the coverage thresholds)
- [ ] `pnpm test:security`, `pnpm test:integration`; new test files added to those script lists
- [ ] `pnpm verify`, `pnpm docs:validate`, `pnpm audit:deps`
- [ ] `pnpm build:cf`, `pnpm verify:bundle`, `pnpm test:worker`, run sequentially
- [ ] Secret scans of the current tree and full history

Not in CI; run when relevant:

- [ ] Runner or Python execution: `pnpm test:runner:assets`, `pnpm test:runner:input`, `pnpm test:runner`
- [ ] UI or accessibility: `pnpm test:a11y`
- [ ] Meant to look the same: `pnpm test:visual` against baselines recorded before the change

## UI

- [ ] No UI change, or before/after screenshots attached below
- [ ] UI change uses only the design tokens and scales in `docs/DESIGN_SYSTEM.md` (no colour values, default-palette classes, opacity on colour tokens, `dark:` colour classes or pixel text sizes)

## Records

- [ ] `docs/AGENT_LOG.md` entry added (agent sessions)
- [ ] `docs/TESTING_EVIDENCE.md` updated only with results actually executed for this change, or not touched
- [ ] Schema change: a new migration with the next sequence number; no applied migration edited

## Rollback

<!-- How to undo this change: which commits to revert, and any migration, data, runner or deploy-order step a revert does not undo. -->
