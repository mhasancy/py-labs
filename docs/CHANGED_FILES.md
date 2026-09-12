# Complete cumulative change index — v1.7.5

Compared with the clean v1.6.0 P0/P1 source: **200 new files and 154 updated files**. The ZIP includes the entire repository, including unchanged P0/P1 implementations and required pinned runner assets. `COMPLETE_UPDATED_FILES.md` provides the complete final text of each changed UTF-8 file; binary artifacts are included at their exact paths in the ZIP.

`P2_IMPLEMENTATION.md` maps all twelve requested areas to original audit sections, implementation, impact and migration/configuration changes. The version-specific `V1_7_*_UPDATE.md` notes describe subsequent fixes; these are also included in the complete files below. `SECURITY_AUDIT_SUMMARY.md` retains the cumulative security and repair summary. The audit was Markdown without pages; no page references are invented. `MIGRATION_ROLLBACK.md` and `DEPLOYMENT_CHECKLIST.md` give deployment order and operator gates.

No prior file contents, secrets or runtime records are embedded in the baseline digest manifest. The archive excludes Git history, databases, uploads, environment secrets and browser test state. Binary dependency archives and the coverage HTML archive are source/evidence assets, not runtime user uploads.

| Status | Complete repository path |
| --- | --- |
| [UPDATED] | `.env.example` |
| [UPDATED] | `.github/workflows/ci.yml` |
| [NEW FILE] | `.github/workflows/dependency-audit.yml` |
| [NEW FILE] | `.github/workflows/secret-scan.yml` |
| [NEW FILE] | `.gitleaks.toml` |
| [UPDATED] | `AGENTS.md` |
| [UPDATED] | `CHANGELOG.md` |
| [UPDATED] | `CLAUDE.md` |
| [UPDATED] | `MANIFEST.md` |
| [UPDATED] | `README.md` |
| [UPDATED] | `cloudflare-env.d.ts` |
| [UPDATED] | `custom-worker.mjs` |
| [NEW FILE] | `docs/ACCESSIBILITY_REPORT.md` |
| [NEW FILE] | `docs/ALERTING_RULES.md` |
| [UPDATED] | `docs/API_CONTRACTS.md` |
| [NEW FILE] | `docs/API_REFERENCE.md` |
| [UPDATED] | `docs/ARCHITECTURE.md` |
| [UPDATED] | `docs/AUTHENTICATION_AND_SECURITY.md` |
| [NEW FILE] | `docs/CACHING_STRATEGY.md` |
| [UPDATED] | `docs/CHANGED_FILES.md` |
| [UPDATED] | `docs/CLOUDFLARE_DEPLOYMENT.md` |
| [UPDATED] | `docs/COMPLETE_UPDATED_FILES.md` |
| [NEW FILE] | `docs/COVERAGE_POLICY.md` |
| [UPDATED] | `docs/CREDENTIAL_ROTATION.md` |
| [NEW FILE] | `docs/D1_READ_QUOTA_STATUS.md` |
| [NEW FILE] | `docs/D1_READ_REPLICAS.md` |
| [UPDATED] | `docs/DATABASE_AND_MIGRATIONS.md` |
| [NEW FILE] | `docs/DATABASE_PERFORMANCE.md` |
| [UPDATED] | `docs/DATA_IMPORT.md` |
| [NEW FILE] | `docs/DATA_RETENTION.md` |
| [NEW FILE] | `docs/DEPENDENCY_MANAGEMENT.md` |
| [UPDATED] | `docs/DEPLOYMENT_CHECKLIST.md` |
| [UPDATED] | `docs/DEVELOPER_GUIDE.md` |
| [UPDATED] | `docs/IMPLEMENTATION_RUNNER.md` |
| [UPDATED] | `docs/IMPLEMENTATION_STORAGE.md` |
| [NEW FILE] | `docs/INCIDENT_RESPONSE.md` |
| [UPDATED] | `docs/INDEX.md` |
| [NEW FILE] | `docs/MIGRATION_ROLLBACK.md` |
| [UPDATED] | `docs/MIGRATION_RUNBOOK.md` |
| [UPDATED] | `docs/OBSERVABILITY_RUNBOOK.md` |
| [NEW FILE] | `docs/P2_DOMAIN_REFACTOR.md` |
| [NEW FILE] | `docs/P2_FRONTEND.md` |
| [NEW FILE] | `docs/P2_IMPLEMENTATION.md` |
| [NEW FILE] | `docs/P2_PRIVACY_AND_OPERATIONS.md` |
| [NEW FILE] | `docs/PERFORMANCE_IMPROVEMENTS.md` |
| [NEW FILE] | `docs/PRIVACY_IMPACT_ASSESSMENT.md` |
| [UPDATED] | `docs/READINESS_REPORT.md` |
| [UPDATED] | `docs/SECURITY_AUDIT_SUMMARY.md` |
| [UPDATED] | `docs/STORAGE_AND_R2.md` |
| [UPDATED] | `docs/TESTING_EVIDENCE.md` |
| [NEW FILE] | `docs/UPLOAD_FORMATS_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_1_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_2_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_3_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_4_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_5_UPDATE.md` |
| [UPDATED] | `docs/VERIFICATION_REPORT.md` |
| [UPDATED] | `docs/WORKER_RUNTIME_SMOKE.md` |
| [UPDATED] | `docs/architecture/current-state.md` |
| [UPDATED] | `docs/audit/architecture-audit.md` |
| [UPDATED] | `docs/audit/performance-audit.md` |
| [UPDATED] | `docs/audit/security-audit.md` |
| [UPDATED] | `docs/audit/ui-ux-audit.md` |
| [NEW FILE] | `docs/coverage-policy.svg` |
| [UPDATED] | `docs/decision-log.md` |
| [NEW FILE] | `docs/evidence/accessibility-console.txt` |
| [NEW FILE] | `docs/evidence/accessibility-results.json` |
| [NEW FILE] | `docs/evidence/d1-row-reads.json` |
| [NEW FILE] | `docs/evidence/database-benchmark.json` |
| [NEW FILE] | `docs/evidence/p1-source-manifest.sha256` |
| [NEW FILE] | `docs/evidence/p2-browser-critical.txt` |
| [NEW FILE] | `docs/evidence/p2-bundle-after.json` |
| [NEW FILE] | `docs/evidence/p2-bundle-before.json` |
| [NEW FILE] | `docs/evidence/p2-bundle-check.txt` |
| [NEW FILE] | `docs/evidence/p2-coverage-html.zip` |
| [NEW FILE] | `docs/evidence/p2-coverage-summary.json` |
| [NEW FILE] | `docs/evidence/p2-coverage.txt` |
| [NEW FILE] | `docs/evidence/p2-dependency-audit.json` |
| [NEW FILE] | `docs/evidence/p2-integration.txt` |
| [NEW FILE] | `docs/evidence/p2-openapi.txt` |
| [NEW FILE] | `docs/evidence/p2-password-runtime.txt` |
| [NEW FILE] | `docs/evidence/p2-private-sourcemaps.txt` |
| [NEW FILE] | `docs/evidence/p2-release-scan.json` |
| [NEW FILE] | `docs/evidence/p2-runner.txt` |
| [NEW FILE] | `docs/evidence/p2-sbom.txt` |
| [NEW FILE] | `docs/evidence/p2-security.txt` |
| [NEW FILE] | `docs/evidence/p2-structure.txt` |
| [NEW FILE] | `docs/evidence/p2-worker-runtime.json` |
| [NEW FILE] | `docs/evidence/python-startup-v1.7.1.json` |
| [NEW FILE] | `docs/evidence/sbom.all.cdx.json` |
| [UPDATED] | `docs/evidence/sbom.cdx.json` |
| [NEW FILE] | `docs/evidence/security-tools-validation.json` |
| [NEW FILE] | `docs/evidence/v171-accessibility-results.json` |
| [NEW FILE] | `docs/evidence/v171-bundle.json` |
| [NEW FILE] | `docs/evidence/v171-coverage-html.zip` |
| [NEW FILE] | `docs/evidence/v171-coverage-summary.json` |
| [NEW FILE] | `docs/evidence/v171-release-scan.json` |
| [NEW FILE] | `docs/evidence/v171-worker-smoke.json` |
| [NEW FILE] | `docs/evidence/v172-bundle.json` |
| [NEW FILE] | `docs/evidence/v172-coverage-html.zip` |
| [NEW FILE] | `docs/evidence/v172-coverage-summary.json` |
| [NEW FILE] | `docs/evidence/v172-release-scan.json` |
| [NEW FILE] | `docs/evidence/v172-runner-assets.json` |
| [NEW FILE] | `docs/evidence/v172-worker-smoke.json` |
| [NEW FILE] | `docs/evidence/v173-bundle.json` |
| [NEW FILE] | `docs/evidence/v173-coverage-html.zip` |
| [NEW FILE] | `docs/evidence/v173-coverage-summary.json` |
| [NEW FILE] | `docs/evidence/v173-dependency-audit.json` |
| [NEW FILE] | `docs/evidence/v173-release-scan.json` |
| [NEW FILE] | `docs/evidence/v173-runner-assets.json` |
| [NEW FILE] | `docs/evidence/v173-runner-input-native.json` |
| [NEW FILE] | `docs/evidence/v173-worker-smoke.json` |
| [NEW FILE] | `docs/evidence/v174-bundle.json` |
| [NEW FILE] | `docs/evidence/v174-coverage-html.zip` |
| [NEW FILE] | `docs/evidence/v174-coverage-summary.json` |
| [NEW FILE] | `docs/evidence/v174-dependency-audit.json` |
| [NEW FILE] | `docs/evidence/v174-release-scan.json` |
| [NEW FILE] | `docs/evidence/v174-runner-assets.json` |
| [NEW FILE] | `docs/evidence/v174-runner-input-native.json` |
| [NEW FILE] | `docs/evidence/v174-worker-smoke.json` |
| [NEW FILE] | `docs/evidence/v175-bundle.json` |
| [NEW FILE] | `docs/evidence/v175-coverage-html.zip` |
| [NEW FILE] | `docs/evidence/v175-coverage-summary.json` |
| [NEW FILE] | `docs/evidence/v175-dependency-audit.json` |
| [NEW FILE] | `docs/evidence/v175-output-batching.json` |
| [NEW FILE] | `docs/evidence/v175-release-scan.json` |
| [NEW FILE] | `docs/evidence/v175-runner-assets.json` |
| [NEW FILE] | `docs/evidence/v175-runner-input-native.json` |
| [NEW FILE] | `docs/evidence/v175-worker-smoke.json` |
| [UPDATED] | `docs/modernization-plan.md` |
| [NEW FILE] | `docs/monitoring/pingdom-check.json` |
| [NEW FILE] | `migrations/0014_performance_indexes.sql` |
| [NEW FILE] | `migrations/0015_summary_tables.sql` |
| [NEW FILE] | `migrations/0016_read_budget.sql` |
| [NEW FILE] | `migrations/0017_quiz_xp_awards.sql` |
| [NEW FILE] | `migrations/rollback/0014_performance_indexes.sql` |
| [NEW FILE] | `migrations/rollback/0015_summary_tables.sql` |
| [NEW FILE] | `migrations/rollback/0016_read_budget.sql` |
| [UPDATED] | `next.config.ts` |
| [NEW FILE] | `openapi.yaml` |
| [UPDATED] | `package.json` |
| [NEW FILE] | `playwright.a11y.config.ts` |
| [UPDATED] | `pnpm-lock.yaml` |
| [UPDATED] | `public/_headers` |
| [NEW FILE] | `redocly.yaml` |
| [UPDATED] | `runner/public/frame.mjs` |
| [NEW FILE] | `runner/public/output-buffer.mjs` |
| [UPDATED] | `runner/public/protocol.mjs` |
| [UPDATED] | `runner/public/runtime.mjs` |
| [UPDATED] | `runner/script/build.mjs` |
| [UPDATED] | `runner/script/test-app.mjs` |
| [UPDATED] | `runner/src/frame.ts` |
| [NEW FILE] | `runner/src/output-buffer.ts` |
| [UPDATED] | `runner/src/protocol.ts` |
| [UPDATED] | `runner/src/runtime.ts` |
| [UPDATED] | `runner/src/worker.ts` |
| [NEW FILE] | `script/analyze-bundle.ts` |
| [NEW FILE] | `script/analyze-coverage.ts` |
| [NEW FILE] | `script/benchmark-d1-reads.mjs` |
| [NEW FILE] | `script/benchmark-database.ts` |
| [NEW FILE] | `script/benchmark-output-batching.ts` |
| [NEW FILE] | `script/coverage-policy.mjs` |
| [UPDATED] | `script/deploy.mjs` |
| [UPDATED] | `script/e2e-server.mjs` |
| [NEW FILE] | `script/fixtures/d1-read-queries.json` |
| [NEW FILE] | `script/generate-sbom.sh` |
| [NEW FILE] | `script/install-security-tools.py` |
| [UPDATED] | `script/monitor.mjs` |
| [NEW FILE] | `script/purge-curriculum.ts` |
| [UPDATED] | `script/release.py` |
| [NEW FILE] | `script/render-release-codebook.py` |
| [NEW FILE] | `script/scan-secrets.py` |
| [NEW FILE] | `script/security-tools.lock.json` |
| [NEW FILE] | `script/smoke-runner-assets.mjs` |
| [UPDATED] | `script/smoke-worker.mjs` |
| [NEW FILE] | `script/test-runner-input.mjs` |
| [NEW FILE] | `script/validate-sbom.mjs` |
| [UPDATED] | `script/verify-readiness.mjs` |
| [UPDATED] | `src/actions/quiz-submit.ts` |
| [UPDATED] | `src/app/account/page.tsx` |
| [UPDATED] | `src/app/achievements/page.tsx` |
| [UPDATED] | `src/app/actions/admin.ts` |
| [UPDATED] | `src/app/actions/auth.ts` |
| [UPDATED] | `src/app/actions/feedback.ts` |
| [UPDATED] | `src/app/actions/files.ts` |
| [UPDATED] | `src/app/actions/learn.ts` |
| [UPDATED] | `src/app/actions/notifications.ts` |
| [UPDATED] | `src/app/actions/playground.ts` |
| [UPDATED] | `src/app/admin/activity/page.tsx` |
| [UPDATED] | `src/app/admin/feedback/page.tsx` |
| [UPDATED] | `src/app/admin/files/page.tsx` |
| [UPDATED] | `src/app/admin/layout.tsx` |
| [UPDATED] | `src/app/admin/learners/page.tsx` |
| [UPDATED] | `src/app/admin/notifications/page.tsx` |
| [UPDATED] | `src/app/admin/page.tsx` |
| [UPDATED] | `src/app/admin/recovery/page.tsx` |
| [UPDATED] | `src/app/admin/users/[id]/page.tsx` |
| [UPDATED] | `src/app/api/auth/google/callback/route.ts` |
| [UPDATED] | `src/app/api/auth/google/route.ts` |
| [UPDATED] | `src/app/api/certificate/verify/[id]/route.ts` |
| [NEW FILE] | `src/app/api/curriculum/[version]/route.ts` |
| [NEW FILE] | `src/app/api/curriculum/latest/route.ts` |
| [UPDATED] | `src/app/api/files/[id]/route.ts` |
| [UPDATED] | `src/app/api/files/upload/route.ts` |
| [UPDATED] | `src/app/api/health/route.ts` |
| [UPDATED] | `src/app/api/internal/maintenance/route.ts` |
| [UPDATED] | `src/app/api/telemetry/route.ts` |
| [UPDATED] | `src/app/certificate/page.tsx` |
| [UPDATED] | `src/app/certificate/verify/[id]/page.tsx` |
| [UPDATED] | `src/app/cheatsheet/[id]/page.tsx` |
| [UPDATED] | `src/app/course/page.tsx` |
| [UPDATED] | `src/app/dashboard/page.tsx` |
| [UPDATED] | `src/app/exam/final/page.tsx` |
| [UPDATED] | `src/app/exam/module/[id]/page.tsx` |
| [UPDATED] | `src/app/files/page.tsx` |
| [UPDATED] | `src/app/globals.css` |
| [UPDATED] | `src/app/layout.tsx` |
| [UPDATED] | `src/app/leaderboard/page.tsx` |
| [UPDATED] | `src/app/lesson/[id]/page.tsx` |
| [UPDATED] | `src/app/module/[id]/page.tsx` |
| [UPDATED] | `src/app/notes/page.tsx` |
| [UPDATED] | `src/app/notifications/page.tsx` |
| [UPDATED] | `src/app/page.tsx` |
| [UPDATED] | `src/app/practice/[moduleId]/page.tsx` |
| [UPDATED] | `src/app/practice/page.tsx` |
| [UPDATED] | `src/app/privacy/page.tsx` |
| [UPDATED] | `src/app/quiz/[lessonId]/page.tsx` |
| [UPDATED] | `src/app/quizzes/page.tsx` |
| [UPDATED] | `src/app/reference/[category]/[id]/page.tsx` |
| [UPDATED] | `src/app/review/page.tsx` |
| [UPDATED] | `src/app/saved/page.tsx` |
| [UPDATED] | `src/app/terms/page.tsx` |
| [UPDATED] | `src/components/admin-learners-table.tsx` |
| [UPDATED] | `src/components/admin-sidebar.tsx` |
| [UPDATED] | `src/components/code.tsx` |
| [NEW FILE] | `src/components/dashboard/activity-heatmap.tsx` |
| [NEW FILE] | `src/components/dashboard/recent-quiz-attempts.tsx` |
| [NEW FILE] | `src/components/dashboard/section-skeleton.tsx` |
| [NEW FILE] | `src/components/delete-account-form.tsx` |
| [UPDATED] | `src/components/docs-client.tsx` |
| [NEW FILE] | `src/components/drive-refresh.tsx` |
| [NEW FILE] | `src/components/learning-refresh.tsx` |
| [UPDATED] | `src/components/lesson-client.tsx` |
| [UPDATED] | `src/components/module-labs.tsx` |
| [UPDATED] | `src/components/nav.tsx` |
| [UPDATED] | `src/components/notification-bell.tsx` |
| [UPDATED] | `src/components/notifications-page-client.tsx` |
| [UPDATED] | `src/components/playground-client.tsx` |
| [NEW FILE] | `src/components/privacy-contact.tsx` |
| [UPDATED] | `src/components/quiz-runner.tsx` |
| [UPDATED] | `src/components/quiz.tsx` |
| [UPDATED] | `src/components/save-button.tsx` |
| [UPDATED] | `src/components/saved-list.tsx` |
| [UPDATED] | `src/content/changelog.json` |
| [UPDATED] | `src/db/client.ts` |
| [NEW FILE] | `src/db/d1-types.ts` |
| [NEW FILE] | `src/db/database-session.ts` |
| [UPDATED] | `src/db/learning-schema.ts` |
| [NEW FILE] | `src/db/queries/admin.ts` |
| [NEW FILE] | `src/db/queries/analytics.ts` |
| [NEW FILE] | `src/db/queries/auth.ts` |
| [NEW FILE] | `src/db/queries/certificates.ts` |
| [NEW FILE] | `src/db/queries/files.ts` |
| [NEW FILE] | `src/db/queries/index.ts` |
| [NEW FILE] | `src/db/queries/learning.ts` |
| [NEW FILE] | `src/db/queries/notifications.ts` |
| [NEW FILE] | `src/db/queries/sessions.ts` |
| [NEW FILE] | `src/db/queries/shared.ts` |
| [NEW FILE] | `src/db/queries/user-record.ts` |
| [NEW FILE] | `src/db/queries/users.ts` |
| [NEW FILE] | `src/db/queries.ts` |
| [UPDATED] | `src/db/schema.ts` |
| [NEW FILE] | `src/db/summary-queries.ts` |
| [NEW FILE] | `src/jobs/update-summaries.ts` |
| [NEW FILE] | `src/lib/account-erasure.ts` |
| [NEW FILE] | `src/lib/api-context.ts` |
| [UPDATED] | `src/lib/assessment-contract.ts` |
| [UPDATED] | `src/lib/assessment.ts` |
| [NEW FILE] | `src/lib/cache-invalidation.ts` |
| [NEW FILE] | `src/lib/cache-strategy.ts` |
| [UPDATED] | `src/lib/certificates.ts` |
| [NEW FILE] | `src/lib/database-request-context.ts` |
| [NEW FILE] | `src/lib/document-save-queue.ts` |
| [NEW FILE] | `src/lib/drive-refresh.ts` |
| [UPDATED] | `src/lib/editor.ts` |
| [NEW FILE] | `src/lib/learning-refresh.ts` |
| [NEW FILE] | `src/lib/logging.ts` |
| [UPDATED] | `src/lib/observability.ts` |
| [NEW FILE] | `src/lib/output-batcher.ts` |
| [NEW FILE] | `src/lib/public-curriculum.ts` |
| [UPDATED] | `src/lib/python-worker-bridge.ts` |
| [UPDATED] | `src/lib/python.ts` |
| [UPDATED] | `src/lib/queries.ts` |
| [UPDATED] | `src/lib/session.ts` |
| [UPDATED] | `src/lib/storage.ts` |
| [UPDATED] | `src/lib/upload-stream.ts` |
| [UPDATED] | `src/middleware.ts` |
| [NEW FILE] | `tests/accessibility-tokens.test.ts` |
| [NEW FILE] | `tests/accessibility.test.ts` |
| [NEW FILE] | `tests/api-catalog.test.ts` |
| [NEW FILE] | `tests/api-context.test.ts` |
| [UPDATED] | `tests/assessment-security.test.ts` |
| [NEW FILE] | `tests/cache-strategy.test.ts` |
| [NEW FILE] | `tests/coverage-gate.test.ts` |
| [NEW FILE] | `tests/critical-paths.test.ts` |
| [NEW FILE] | `tests/curriculum-route.test.ts` |
| [NEW FILE] | `tests/d1-sessions.test.ts` |
| [UPDATED] | `tests/database-d1.integration.test.ts` |
| [NEW FILE] | `tests/db/queries/admin.test.ts` |
| [NEW FILE] | `tests/db/queries/analytics.test.ts` |
| [NEW FILE] | `tests/db/queries/architecture.test.ts` |
| [NEW FILE] | `tests/db/queries/auth.test.ts` |
| [NEW FILE] | `tests/db/queries/certificates.test.ts` |
| [NEW FILE] | `tests/db/queries/files.test.ts` |
| [NEW FILE] | `tests/db/queries/fixture.ts` |
| [NEW FILE] | `tests/db/queries/learning.test.ts` |
| [NEW FILE] | `tests/db/queries/legacy-export-contract.json` |
| [NEW FILE] | `tests/db/queries/notifications.test.ts` |
| [NEW FILE] | `tests/db/queries/users.test.ts` |
| [NEW FILE] | `tests/document-save-queue.test.ts` |
| [NEW FILE] | `tests/drive-refresh.test.ts` |
| [NEW FILE] | `tests/e2e/admin-sidebar.spec.ts` |
| [NEW FILE] | `tests/e2e/execution-smoothness.spec.ts` |
| [UPDATED] | `tests/e2e/learning.spec.ts` |
| [UPDATED] | `tests/e2e/playground.spec.ts` |
| [NEW FILE] | `tests/e2e/quiz-feedback.spec.ts` |
| [NEW FILE] | `tests/editor-loader.test.ts` |
| [UPDATED] | `tests/feedback-fixes.test.ts` |
| [NEW FILE] | `tests/health-route.test.ts` |
| [NEW FILE] | `tests/integration/account-erasure.test.ts` |
| [NEW FILE] | `tests/learning-refresh.test.ts` |
| [NEW FILE] | `tests/logging.test.ts` |
| [NEW FILE] | `tests/notification-read-cost.test.ts` |
| [NEW FILE] | `tests/output-batcher.test.ts` |
| [NEW FILE] | `tests/p2-database-summaries.test.ts` |
| [UPDATED] | `tests/password.test.ts` |
| [UPDATED] | `tests/playground-save.test.ts` |
| [NEW FILE] | `tests/presentation-helpers.test.ts` |
| [NEW FILE] | `tests/python-client.test.ts` |
| [UPDATED] | `tests/python-isolation.test.ts` |
| [NEW FILE] | `tests/quiz-feedback.test.tsx` |
| [NEW FILE] | `tests/read-budget.test.ts` |
| [UPDATED] | `tests/runner/isolation.spec.ts` |
| [NEW FILE] | `tests/runner/performance.spec.ts` |
| [NEW FILE] | `tests/runner-assets.test.ts` |
| [NEW FILE] | `tests/runner-frame.test.ts` |
| [NEW FILE] | `tests/runner-output.test.ts` |
| [NEW FILE] | `tests/security/account-erasure-action.test.ts` |
| [UPDATED] | `tests/security/feedback-action.test.ts` |
| [UPDATED] | `tests/site-pages.test.ts` |
| [NEW FILE] | `tests/upload-formats.test.ts` |
| [UPDATED] | `tests/upload-stream.security.test.ts` |
| [UPDATED] | `vitest.config.mts` |
| [UPDATED] | `wrangler.jsonc` |
