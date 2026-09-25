# Agent change log

Every agent session that changes files in this repository adds one entry here in the same change (see [AGENTS.md](../AGENTS.md#agent-change-log)). The log answers "what did an agent change, why, and how do we undo it". It is not a results record: executed commands and their outcomes go to [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), and an entry links them instead of restating numbers. Work before this log started is in `git log` and [CHANGELOG.md](../CHANGELOG.md); it is not backfilled.

Rules:

- Newest entry first. One entry per session or pull request; a session that spans several commits lists them.
- Name files or file groups, not every line. Say what was deliberately left alone when that matters.
- Risks are what could still go wrong after the change, not what was checked.
- Rollback must be something a person can run without the agent: a revert, a flag, a migration note.

Template:

```markdown
## YYYY-MM-DD — <short goal>

- **Agent:** <tool and model>, <session, branch or PR>
- **Goal:** <what was asked, in one or two sentences>
- **Files changed:** <files or groups, with commits>
- **Rationale:** <why this approach; what was rejected and why>
- **Risks:** <what could still go wrong>
- **Rollback:** <exact steps>
- **Evidence:** <link to the TESTING_EVIDENCE.md addendum or CI run>
```

---

## 2026-09-25 — Phase 1, step 2: CSS consolidation, dead code, SQL into domains

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-1-design-system`, worktree `../py-labs-phase0`. Baselines were recorded by the owner before these changes.
- **Goal:** The approved Phase 1 clean-up with no visible change: consolidate `globals.css`, delete unused UI code, and move Server Action SQL into the query domains.
- **Files changed:**
  - `src/app/globals.css` (1,714 → 1,432 lines): removed classes and keyframes nothing uses (terminal dots/body/tokens, code rain, 3D flip helpers, `badge-glow`, `code-scan-line`, `gradient-border-animated`, `nav-link-glow`, feedback-panel animations, `gradient-text`/`heading-gradient` aliases, `slide-up-6…9`, `pop-in-1…6`, `gradient-shift`, `scan-line`), the first `cursor-blink` and `.terminal-cursor` (fully overridden by later copies), the first `.hover-lift` (its one surviving declaration, hover `border-color`, merged into the later rule, which keeps the cascade order), an empty rule, and every `.cm-s-MahadiLabs` selector (CodeMirror is always created with the `PyLabs` theme).
  - Deleted `src/components/animated-counter.tsx`, `src/components/page-loading.tsx` and `src/components/ui/{accordion,alert,avatar,progress,scroll-area,separator,sheet,switch,table,tabs,textarea}.tsx`, which nothing imports.
  - `src/db/queries/users.ts` (`setForceNameChange`), `src/db/queries/files.ts` (`insertFileReport`, `moderateReportedFile`, `liftFileQuarantine`), `src/db/queries/learning.ts` (`isLessonCompleted`), called from `src/app/actions/{admin,auth,files}.ts` and `src/actions/quiz-submit.ts`; the SQL text is unchanged. New test in `tests/db/queries/files.test.ts`.
  - Test harness stability: `playwright.visual.config.ts`, `tests/visual/pages.spec.ts`, `script/e2e-server.mjs` (Windows).
  - Docs: `docs/DESIGN_SYSTEM.md`, `docs/ARCHITECTURE.md` (known debt), `CHANGELOG.md`, `docs/TESTING_EVIDENCE.md`.
- **Rationale:** Only deletions and merges whose result the cascade proves identical, checked against screenshots of every route. `.nav-spacer` stays in the navigation lock selector although no element carries it: the spacer lost the class by accident and restoring it is a layout fix for the owner to approve. The feedback insert, the readiness probes and the maintenance deletes keep their SQL (reasons in ARCHITECTURE.md known debt).
- **Risks:** Hover and animation states are not in static screenshots; the `.hover-lift` merge was checked by reading the cascade. Tailwind no longer sees class names from deleted files, which matters only if a class was built dynamically elsewhere; none was found. The new query functions keep the old non-atomic two-statement moderation.
- **Rollback:** Revert this step's commit. No migration or data change.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 1 screenshot baselines" (post-change `pnpm test:visual` row); typecheck, lint and coverage runs are pending.

## 2026-09-25 — Phase 1, step 1: screenshot baselines and design-system guide

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-1-design-system` from `production-hardening` after the Phase 0 merge, worked in the worktree `../py-labs-phase0`.
- **Goal:** Phase 1 of the approved plan consolidates styling and removes dead code with zero visual change. This step adds the proof tool first, so baselines are recorded on unchanged code, and documents the design system.
- **Files changed:** new `playwright.visual.config.ts`, `tests/visual/pages.spec.ts`, `docs/DESIGN_SYSTEM.md`; `package.json` (`test:visual`, `test:visual:update`), `.gitignore` (`.visual-baseline/`), `script/release.py` (ships the new config), `.github/CONTRIBUTING.md`, `.github/pull_request_template.md`, `docs/ARCHITECTURE.md`, `docs/INDEX.md`; `script/e2e-server.mjs` starts pnpm through a shell on Windows (it exited at once there, which also blocked `test:e2e` and `test:a11y` on Windows) and names the failed step. No application source changed.
- **Rationale:** Full-page screenshots of every route in both themes at desktop and phone size, compared with zero pixel tolerance, are the cheapest proof that a CSS refactor changed nothing. Moving parts are frozen rather than masked (paused page clock, seeded `Math.random`, reduced motion) so the animated home page is still compared. Baselines stay local because they depend on the machine's fonts and browser build.
- **Risks:** The paused clock means timer-driven UI is compared in its first state only. The phone-width `/admin/reports` footer can shift by a sub-pixel between runs.
- **Rollback:** Revert this step's commit. Nothing runs in CI or production.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 1 screenshot baselines".

## 2026-09-25 — Central study-timer config; private-repo security policy

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-0-hygiene`, worked in the separate worktree `../py-labs-phase0` so the owner's checkout was not switched.
- **Goal:** The owner asked for every lesson/timer duration to live in one place and be adjustable like an environment setting, while keeping the three test versions of lesson 1. The owner also reported the repository is private on GitHub Free.
- **Files changed:** new `src/lib/xp/study-time.ts` and `tests/study-time.test.ts`; `src/lib/xp/service.ts` (timer-XP check), `src/app/actions/learn.ts` (lesson XP), `src/components/lesson-client.tsx`, `src/components/cheatsheet-timer.tsx`, `src/components/docs-client.tsx` (timers and labels), `tests/study-timer.test.ts` (agreement test now pins the shared config instead of literal 180s), `.env.example`, `README.md`, `CHANGELOG.md`; `.github/SECURITY.md` (reporting channel and branch-protection rule for a private Free repository).
- **Rationale:** Four copies of "180 seconds, capped for dev mode" and two copies of the 0.9 lesson fraction could drift apart, and one label already said 5 min where 3 min applied. One build-time variable feeds both the browser and the server check, so they cannot disagree. The default stays 180 seconds, so nothing changes until the owner sets it. Lesson v2/v3 views are untouched; they use the same `LessonClient` timer.
- **Risks:** The value is inlined at build time: changing it needs a rebuild and deploy. An invalid value falls back to 180 seconds rather than failing. Private vulnerability reporting and enforced branch protection are unavailable on this plan; merging only green pull requests is a working rule.
- **Rollback:** Revert this entry's commit. No migration or stored data depends on it.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 0" (study-time follow-up row).

## 2026-09-25 — Phase 0: MVP foundation hygiene

- **Agent:** Claude Code (Claude Opus 5.5), branch `mvp/phase-0-hygiene`. Discovery and plan were approved by the owner before any change.
- **Goal:** Non-breaking hygiene from the approved MVP plan: make CI enforce the documented gates, stop tests writing into the checkout, add governance docs and this log, fix documentation drift, and close the timer XP exploit early because it was live.
- **Files changed:**
  - `package.json`, `pnpm-lock.yaml`, `CLAUDE.md`: the owner's pending pnpm 12.6.0 bump and quick reference, recovered from a Cline checkpoint that had stashed them, committed with the CI pnpm fix.
  - `.github/workflows/ci.yml`: pnpm version from `packageManager`; `test:coverage:check` replaces `pnpm test`; `test:worker`; a `secrets` job (blocking current-tree scan, reporting history scan); weekly schedule, manual dispatch, concurrency, timeouts.
  - `src/app/actions/timer.ts`, `src/lib/xp/service.ts`, `src/lib/xp/contracts.ts`, `tests/db/queries/timer-xp.test.ts`, the `test:security` list: timer XP accepts only the two real timers and bounded seconds, at the action and in the award path (SEC-1).
  - `tests/db/queries/fixture.ts`, `tests/playground-save.test.ts`, `tests/security/release.test.ts`: per-test temporary `STORAGE_DIR` and `python3 -B`, so `pnpm test` leaves no `pylabs.db`, `storage/` or `__pycache__` behind.
  - `tsconfig.json` (`noImplicitOverride`, `noFallthroughCasesInSwitch`), `.editorconfig`, `.nvmrc`, `.gitignore`, `script/release.py` (ships the two new root files), `script/render-release-codebook.py` (UTF-8).
  - `.github/CONTRIBUTING.md`, `.github/SECURITY.md`, `.github/pull_request_template.md`, `.github/CODEOWNERS`, `.github/dependabot.yml` (GitHub Actions only), `AGENTS.md` (agent change-log rule), this file.
  - Docs: `README.md` (MVP story, stack, environment variables, deploy, known limitations), `docs/ARCHITECTURE.md` (routes, edge, jobs, observability, UI kit, known debt), `docs/API_REFERENCE.md` plus a completeness assertion in `tests/api-catalog.test.ts`, three corrected action signatures in `openapi.yaml`, `CHANGELOG.md` (`[Unreleased]`), `docs/DEPENDENCY_MANAGEMENT.md` (update policy, held majors), and drift fixes in `MANIFEST.md`, `docs/INDEX.md`, `docs/DEVELOPER_GUIDE.md`, `docs/DEPLOYMENT_CHECKLIST.md`, `docs/MIGRATION_RUNBOOK.md`, `docs/OBSERVABILITY_RUNBOOK.md`, `docs/ALERTING_RULES.md`, `docs/CLOUDFLARE_DEPLOYMENT.md`, `docs/COVERAGE_POLICY.md`, `docs/P2_IMPLEMENTATION.md`, `docs/decision-log.md`, and historical banners on `docs/VERSION_LOG.md` and `docs/D1_READ_QUOTA_STATUS.md`.
- **Rationale:** Make the documents true instead of editing the invariants: CI now runs the history scan AGENTS.md describes, and docs that described nonexistent workflows now describe the real one. New docs live under `docs/` and `.github/` because `script/release.py` only packages allowlisted root files. No `API_DOCS.md` was added; `openapi.yaml` and `API_REFERENCE.md` are the API docs. TypeScript 7 and ESLint 10 stay held (reasons in `DEPENDENCY_MANAGEMENT.md`). No formatter was introduced because tests pin exact CSS and class strings.
- **Risks:** The `secrets` job has not run on GitHub yet, and the scanner download on `ubuntu-latest` is unproven. The history scan reports 49 recorded historical findings without failing; they still need the operator's triage, including confirming the production admin password is not the old seed default. Job timeouts are estimates. GitHub disables the weekly schedule after 60 days without repository activity.
- **Rollback:** Revert the branch's commits (`git revert` each, newest first) or close the pull request. The timer fix has no migration; reverting it restores the old behaviour exactly. Nothing was deployed.
- **Evidence:** [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md), addendum "2026-09-25 Phase 0".
