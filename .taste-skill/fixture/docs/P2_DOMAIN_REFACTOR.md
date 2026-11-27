# P2-11: query domain refactor

## Audit reference

The original audit's **§11, “Documentation and maintainability,” Code ownership row** identified a 2,854-line `queries.ts` with 126 async exports and recommended domain ownership after security blockers were addressed. **§2, “Database layer: D1 and Drizzle”** required retaining one driver boundary and explicit consistency. The original report is Markdown and has no stable page numbering; these section references identify the findings without inventing page numbers.

The P0/P1 source baseline supplied to this phase had a 2,502-line `src/lib/queries.ts`. This implementation moves complete function bodies into dedicated data domains, retains compatibility imports, and updates application consumers to direct imports. There is no duplicated SQL implementation behind the facades.

## Changed files and behavior

| Status | Path | Change and impact |
| --- | --- | --- |
| NEW FILE | `src/db/queries/users.ts` | Identity/profile/role functions and daily goal settings. Preserves primary authorization checks and session revocation on deactivation. |
| NEW FILE | `src/db/queries/auth.ts` | Recovery and explicit provider-linking operations. Preserves atomic attempt counters, browser-bound grants and single-use state transitions. |
| NEW FILE | `src/db/queries/sessions.ts` | Session create/read/delete/expiry functions. Retains digest storage, credential CAS and operator-specific time limits. |
| NEW FILE | `src/db/queries/user-record.ts` | Minimal primary identity lookup shared by account/session domains without circular imports. |
| NEW FILE | `src/db/queries/learning.ts` | Lessons, notes, bookmarks, activity, reviews and achievement synchronization. Retains rejection of client-graded legacy APIs. |
| NEW FILE | `src/db/queries/analytics.ts` | Progress, canonical XP, indexed rank and display histories. Uses P2 summaries for exercise progress, streak, daily goal and heatmap. Leaderboard names, eligibility and rank stay on primary for immediate exclusion/erasure. Adds explicit `getUserTotalXP` and `getUserCompletedLessons` names. |
| NEW FILE | `src/db/queries/files.ts` | Metadata/sharing/access and durable quota displays. No R2 upload is performed inside a database transaction. |
| NEW FILE | `src/db/queries/notifications.ts` | Feed, receipt and publication ownership. Adds an ID tie-breaker after descending timestamps so same-millisecond inserts have deterministic ordering. |
| NEW FILE | `src/db/queries/certificates.ts` | Complete issuance and verification implementation moved from `src/lib/certificates.ts`. Immutable records and SQL eligibility rechecks are unchanged. |
| NEW FILE | `src/db/queries/admin.ts` | Administrative projections, pagination, shared-file views and feedback. Summary-based overview integrates the P2 database work. |
| NEW FILE | `src/db/queries/shared.ts`, `src/db/queries/index.ts` | Small shared constants and an export-only compatibility barrel. |
| NEW FILE | `src/db/queries.ts` | Compatibility facade for callers using the requested database path. |
| UPDATED | `src/lib/queries.ts`, `src/lib/certificates.ts` | Export-only facades; old function identities and async contracts remain usable. |
| UPDATED | Application actions, routes, pages, session helper and type-only UI imports | Import the actual owning domain; mixed queries become separate explicit imports. |
| UPDATED | `script/verify-readiness.mjs` | Requires each domain and counts real async implementations across the domain directory, preserving the pre-existing minimum rather than disabling the gate. |
| NEW FILE | `tests/db/queries/` | Real database domain tests and dependency/export contracts. |
| UPDATED | `tests/security/feedback-action.test.ts` | The existing mock follows the action's new direct administrator-domain import. |
| UPDATED | `docs/ARCHITECTURE.md` | Current module ownership, primary/display-read rules and security boundaries. |

The companion complete-file manifest includes every changed consumer and full source contents. The concise table above groups equivalent import-only changes.

## Compatibility and deployment

No migration is caused by moving files. P2 analytics integration depends on **0014 performance indexes and 0015 summary tables** from the database work; run the documented expand migrations before deploying the P2 application. Existing migrations 0010/0011 are already assigned to security storage/scaling and must never be overwritten or renumbered. Rollback and release sequencing are documented in the migration runbooks.

Existing imports of `@/lib/queries`, `@/db/queries` and `@/lib/certificates` remain supported. New application code should import the owning domain. Do not remove facades until downstream consumers have migrated; the pre-refactor runtime-export fixture tests this contract.

Data methods still return promises. Only the existing pure `toAuthUser` conversion and compatibility `invalidateLeaderboardCache` no-op are synchronous. Directly importing a domain neither authenticates the caller nor makes a method safe to expose as an HTTP endpoint; actions/routes retain their P0/P1 checks.

The daily goal now uses completed lessons, reported practice completions and verified quizzes. Practice can advance a personal habit goal but never verified XP. Heatmap output is bounded to 1–366 days, with a 119-day fallback for a non-finite input. Verified XP and certificate authority continue to come from server-owned assessment records and transactional summaries.

## Verification

The domain suite uses an isolated database for each file and applies the actual migration chain. It checks role assignment, normalization, reserved identities, immediate revocation, profile uniqueness, bounded recovery counts, grant replay, explicit OAuth linking, private-file visibility, share revocation, minimized feedback, goal/XP separation, certificate non-eligibility and deterministic notification ordering. The architecture suite rejects domain cycles and replica helpers in authority modules and checks every original runtime export through both facades.

Commands:

```sh
pnpm exec vitest run tests/db/queries tests/assessment-security.test.ts tests/security/feedback-action.test.ts
pnpm exec vitest run tests/notifications.test.ts tests/db/queries/notifications.test.ts
pnpm exec eslint src/db/queries tests/db/queries --max-warnings=0
node script/verify-readiness.mjs
```

The final scoped run reported **76 passing tests in 14 files** across the domain suites and existing query-efficiency, database-scaling, assessment-security, feedback-action and notification suites. Scoped ESLint passed. Structural readiness verified **131 actual async query implementations**. Final whole-repository counts and coverage supersede these scoped results in `docs/TESTING_EVIDENCE.md`. Local test results do not establish hosted D1 replica lag, global latency or learner concurrency capacity.
