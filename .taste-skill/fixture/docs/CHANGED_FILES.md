# Complete cumulative change index — v1.9.0

Compared with the clean v1.6.0 P0/P1 source: **502 new files and 311 updated files**. The ZIP includes the entire repository, including unchanged P0/P1 implementations and required pinned runner assets. `COMPLETE_UPDATED_FILES.md` provides the complete final text of each changed UTF-8 file; binary artifacts are included at their exact paths in the ZIP.

`P2_IMPLEMENTATION.md` maps all twelve requested areas to original audit sections, implementation, impact and migration/configuration changes. The version-specific `V1_7_*_UPDATE.md` notes describe subsequent fixes; these are also included in the complete files below. `SECURITY_AUDIT_SUMMARY.md` retains the cumulative security and repair summary. The audit was Markdown without pages; no page references are invented. `MIGRATION_ROLLBACK.md` and `DEPLOYMENT_CHECKLIST.md` give deployment order and operator gates.

No prior file contents, secrets or runtime records are embedded in the baseline digest manifest. The archive excludes Git history, databases, uploads, environment secrets and browser test state. Binary dependency archives and the coverage HTML archive are source/evidence assets, not runtime user uploads.

| Status | Complete repository path |
| --- | --- |
| [UPDATED] | `.env.example` |
| [UPDATED] | `.github/workflows/ci.yml` |
| [NEW FILE] | `.gitleaks.toml` |
| [UPDATED] | `AGENTS.md` |
| [UPDATED] | `CHANGELOG.md` |
| [UPDATED] | `CLAUDE.md` |
| [UPDATED] | `cloudflare-env.d.ts` |
| [UPDATED] | `content/cheatsheets.json` |
| [UPDATED] | `content/coding-practice.json` |
| [UPDATED] | `content/CONTENT_SPEC.md` |
| [NEW FILE] | `content/enriched/assert-defensive.json` |
| [NEW FILE] | `content/enriched/comprehensions.json` |
| [NEW FILE] | `content/enriched/context-managers.json` |
| [NEW FILE] | `content/enriched/csv-processing.json` |
| [NEW FILE] | `content/enriched/custom-exceptions.json` |
| [NEW FILE] | `content/enriched/data-pipeline.json` |
| [NEW FILE] | `content/enriched/data-types-conversion.json` |
| [NEW FILE] | `content/enriched/datetime-dates.json` |
| [NEW FILE] | `content/enriched/datetime-parsing.json` |
| [NEW FILE] | `content/enriched/decorators.json` |
| [NEW FILE] | `content/enriched/dict-methods.json` |
| [NEW FILE] | `content/enriched/dictionaries.json` |
| [NEW FILE] | `content/enriched/dunder-methods.json` |
| [NEW FILE] | `content/enriched/encapsulation-property.json` |
| [NEW FILE] | `content/enriched/encodings-binary.json` |
| [NEW FILE] | `content/enriched/errors-exceptions.json` |
| [NEW FILE] | `content/enriched/file-handling.json` |
| [NEW FILE] | `content/enriched/first-program.json` |
| [NEW FILE] | `content/enriched/for-loop.json` |
| [NEW FILE] | `content/enriched/function-arguments.json` |
| [NEW FILE] | `content/enriched/functions.json` |
| [NEW FILE] | `content/enriched/generator-expressions.json` |
| [NEW FILE] | `content/enriched/generators-yield.json` |
| [NEW FILE] | `content/enriched/if-else.json` |
| [NEW FILE] | `content/enriched/inheritance.json` |
| [NEW FILE] | `content/enriched/init-self-attributes.json` |
| [NEW FILE] | `content/enriched/input-output.json` |
| [NEW FILE] | `content/enriched/introspection.json` |
| [NEW FILE] | `content/enriched/iterators-generators.json` |
| [NEW FILE] | `content/enriched/itertools-tools.json` |
| [NEW FILE] | `content/enriched/json-handling.json` |
| [NEW FILE] | `content/enriched/lambda-builtins.json` |
| [NEW FILE] | `content/enriched/list-algorithms.json` |
| [NEW FILE] | `content/enriched/lists.json` |
| [NEW FILE] | `content/enriched/map-filter-reduce.json` |
| [NEW FILE] | `content/enriched/math-statistics.json` |
| [NEW FILE] | `content/enriched/methods-class-static.json` |
| [NEW FILE] | `content/enriched/modules-packages.json` |
| [NEW FILE] | `content/enriched/nested-data-structures.json` |
| [NEW FILE] | `content/enriched/oop-classes.json` |
| [NEW FILE] | `content/enriched/operator-precedence.json` |
| [NEW FILE] | `content/enriched/operators.json` |
| [NEW FILE] | `content/enriched/pathlib-files.json` |
| [NEW FILE] | `content/enriched/pattern-matching.json` |
| [NEW FILE] | `content/enriched/project-bank-account.json` |
| [NEW FILE] | `content/enriched/project-caesar-cipher.json` |
| [NEW FILE] | `content/enriched/project-credit-card.json` |
| [NEW FILE] | `content/enriched/project-expense-tracker.json` |
| [NEW FILE] | `content/enriched/project-guessing-game.json` |
| [NEW FILE] | `content/enriched/project-log-analyzer.json` |
| [NEW FILE] | `content/enriched/project-password-generator.json` |
| [NEW FILE] | `content/enriched/project-tip-calculator.json` |
| [NEW FILE] | `content/enriched/project-todo-list.json` |
| [NEW FILE] | `content/enriched/project-word-stats.json` |
| [NEW FILE] | `content/enriched/random-module.json` |
| [NEW FILE] | `content/enriched/recursion.json` |
| [NEW FILE] | `content/enriched/regex-advanced.json` |
| [NEW FILE] | `content/enriched/regex-basics.json` |
| [NEW FILE] | `content/enriched/scope-recursion.json` |
| [NEW FILE] | `content/enriched/sets-dicts.json` |
| [NEW FILE] | `content/enriched/sets.json` |
| [NEW FILE] | `content/enriched/specialized-collections.json` |
| [NEW FILE] | `content/enriched/string-methods.json` |
| [NEW FILE] | `content/enriched/strings.json` |
| [NEW FILE] | `content/enriched/syntax-comments.json` |
| [NEW FILE] | `content/enriched/try-except-blocks.json` |
| [NEW FILE] | `content/enriched/tuples.json` |
| [NEW FILE] | `content/enriched/type-annotations.json` |
| [NEW FILE] | `content/enriched/variable-arguments.json` |
| [NEW FILE] | `content/enriched/variables-constants.json` |
| [NEW FILE] | `content/enriched/what-is-python.json` |
| [NEW FILE] | `content/enriched/while-break-continue.json` |
| [NEW FILE] | `content/lessons/assert-defensive.json` |
| [NEW FILE] | `content/lessons/comprehensions.json` |
| [NEW FILE] | `content/lessons/context-managers.json` |
| [NEW FILE] | `content/lessons/csv-processing.json` |
| [NEW FILE] | `content/lessons/custom-exceptions.json` |
| [NEW FILE] | `content/lessons/data-pipeline.json` |
| [NEW FILE] | `content/lessons/data-types-conversion.json` |
| [NEW FILE] | `content/lessons/datetime-dates.json` |
| [NEW FILE] | `content/lessons/datetime-parsing.json` |
| [NEW FILE] | `content/lessons/decorators.json` |
| [NEW FILE] | `content/lessons/dict-methods.json` |
| [NEW FILE] | `content/lessons/dictionaries.json` |
| [NEW FILE] | `content/lessons/dunder-methods.json` |
| [NEW FILE] | `content/lessons/encapsulation-property.json` |
| [NEW FILE] | `content/lessons/encodings-binary.json` |
| [NEW FILE] | `content/lessons/errors-exceptions.json` |
| [NEW FILE] | `content/lessons/file-handling.json` |
| [NEW FILE] | `content/lessons/first-program.json` |
| [NEW FILE] | `content/lessons/for-loop.json` |
| [NEW FILE] | `content/lessons/function-arguments.json` |
| [NEW FILE] | `content/lessons/functions.json` |
| [NEW FILE] | `content/lessons/generator-expressions.json` |
| [NEW FILE] | `content/lessons/generators-yield.json` |
| [NEW FILE] | `content/lessons/if-else.json` |
| [NEW FILE] | `content/lessons/inheritance.json` |
| [NEW FILE] | `content/lessons/init-self-attributes.json` |
| [NEW FILE] | `content/lessons/input-output.json` |
| [NEW FILE] | `content/lessons/introspection.json` |
| [NEW FILE] | `content/lessons/iterators-generators.json` |
| [NEW FILE] | `content/lessons/itertools-tools.json` |
| [NEW FILE] | `content/lessons/json-handling.json` |
| [NEW FILE] | `content/lessons/lambda-builtins.json` |
| [NEW FILE] | `content/lessons/list-algorithms.json` |
| [NEW FILE] | `content/lessons/lists.json` |
| [NEW FILE] | `content/lessons/map-filter-reduce.json` |
| [NEW FILE] | `content/lessons/math-statistics.json` |
| [NEW FILE] | `content/lessons/methods-class-static.json` |
| [NEW FILE] | `content/lessons/modules-packages.json` |
| [NEW FILE] | `content/lessons/nested-data-structures.json` |
| [NEW FILE] | `content/lessons/oop-classes.json` |
| [NEW FILE] | `content/lessons/operator-precedence.json` |
| [NEW FILE] | `content/lessons/operators.json` |
| [NEW FILE] | `content/lessons/pathlib-files.json` |
| [NEW FILE] | `content/lessons/pattern-matching.json` |
| [NEW FILE] | `content/lessons/project-bank-account.json` |
| [NEW FILE] | `content/lessons/project-caesar-cipher.json` |
| [NEW FILE] | `content/lessons/project-credit-card.json` |
| [NEW FILE] | `content/lessons/project-expense-tracker.json` |
| [NEW FILE] | `content/lessons/project-guessing-game.json` |
| [NEW FILE] | `content/lessons/project-log-analyzer.json` |
| [NEW FILE] | `content/lessons/project-password-generator.json` |
| [NEW FILE] | `content/lessons/project-tip-calculator.json` |
| [NEW FILE] | `content/lessons/project-todo-list.json` |
| [NEW FILE] | `content/lessons/project-word-stats.json` |
| [NEW FILE] | `content/lessons/random-module.json` |
| [NEW FILE] | `content/lessons/recursion.json` |
| [NEW FILE] | `content/lessons/regex-advanced.json` |
| [NEW FILE] | `content/lessons/regex-basics.json` |
| [NEW FILE] | `content/lessons/scope-recursion.json` |
| [NEW FILE] | `content/lessons/sets-dicts.json` |
| [NEW FILE] | `content/lessons/sets.json` |
| [NEW FILE] | `content/lessons/specialized-collections.json` |
| [NEW FILE] | `content/lessons/string-methods.json` |
| [NEW FILE] | `content/lessons/strings.json` |
| [NEW FILE] | `content/lessons/syntax-comments.json` |
| [NEW FILE] | `content/lessons/try-except-blocks.json` |
| [NEW FILE] | `content/lessons/tuples.json` |
| [NEW FILE] | `content/lessons/type-annotations.json` |
| [NEW FILE] | `content/lessons/variable-arguments.json` |
| [NEW FILE] | `content/lessons/variables-constants.json` |
| [NEW FILE] | `content/lessons/what-is-python.json` |
| [NEW FILE] | `content/lessons/while-break-continue.json` |
| [UPDATED] | `content/m1.json` |
| [NEW FILE] | `content/m10.json` |
| [NEW FILE] | `content/m11.json` |
| [NEW FILE] | `content/m12.json` |
| [UPDATED] | `content/m2.json` |
| [UPDATED] | `content/m3.json` |
| [UPDATED] | `content/m4.json` |
| [UPDATED] | `content/m5.json` |
| [UPDATED] | `content/m6.json` |
| [NEW FILE] | `content/m7.json` |
| [NEW FILE] | `content/m8.json` |
| [NEW FILE] | `content/m9.json` |
| [UPDATED] | `content/practice3.json` |
| [NEW FILE] | `content/quizzes/assert-defensive.json` |
| [UPDATED] | `content/quizzes/comprehensions.json` |
| [NEW FILE] | `content/quizzes/context-managers.json` |
| [NEW FILE] | `content/quizzes/csv-processing.json` |
| [NEW FILE] | `content/quizzes/custom-exceptions.json` |
| [NEW FILE] | `content/quizzes/data-pipeline.json` |
| [UPDATED] | `content/quizzes/data-types-conversion.json` |
| [NEW FILE] | `content/quizzes/datetime-dates.json` |
| [NEW FILE] | `content/quizzes/datetime-parsing.json` |
| [NEW FILE] | `content/quizzes/decorators.json` |
| [NEW FILE] | `content/quizzes/dict-methods.json` |
| [NEW FILE] | `content/quizzes/dictionaries.json` |
| [NEW FILE] | `content/quizzes/dunder-methods.json` |
| [NEW FILE] | `content/quizzes/encapsulation-property.json` |
| [NEW FILE] | `content/quizzes/encodings-binary.json` |
| [UPDATED] | `content/quizzes/errors-exceptions.json` |
| [UPDATED] | `content/quizzes/file-handling.json` |
| [UPDATED] | `content/quizzes/first-program.json` |
| [UPDATED] | `content/quizzes/for-loop.json` |
| [UPDATED] | `content/quizzes/function-arguments.json` |
| [UPDATED] | `content/quizzes/functions.json` |
| [NEW FILE] | `content/quizzes/generator-expressions.json` |
| [NEW FILE] | `content/quizzes/generators-yield.json` |
| [UPDATED] | `content/quizzes/if-else.json` |
| [UPDATED] | `content/quizzes/inheritance.json` |
| [NEW FILE] | `content/quizzes/init-self-attributes.json` |
| [UPDATED] | `content/quizzes/input-output.json` |
| [NEW FILE] | `content/quizzes/introspection.json` |
| [UPDATED] | `content/quizzes/iterators-generators.json` |
| [NEW FILE] | `content/quizzes/itertools-tools.json` |
| [NEW FILE] | `content/quizzes/json-handling.json` |
| [UPDATED] | `content/quizzes/lambda-builtins.json` |
| [NEW FILE] | `content/quizzes/list-algorithms.json` |
| [UPDATED] | `content/quizzes/lists.json` |
| [NEW FILE] | `content/quizzes/map-filter-reduce.json` |
| [NEW FILE] | `content/quizzes/math-statistics.json` |
| [NEW FILE] | `content/quizzes/methods-class-static.json` |
| [UPDATED] | `content/quizzes/modules-packages.json` |
| [NEW FILE] | `content/quizzes/nested-data-structures.json` |
| [UPDATED] | `content/quizzes/oop-classes.json` |
| [NEW FILE] | `content/quizzes/operator-precedence.json` |
| [UPDATED] | `content/quizzes/operators.json` |
| [NEW FILE] | `content/quizzes/pathlib-files.json` |
| [NEW FILE] | `content/quizzes/pattern-matching.json` |
| [NEW FILE] | `content/quizzes/project-bank-account.json` |
| [NEW FILE] | `content/quizzes/project-caesar-cipher.json` |
| [NEW FILE] | `content/quizzes/project-credit-card.json` |
| [NEW FILE] | `content/quizzes/project-expense-tracker.json` |
| [UPDATED] | `content/quizzes/project-guessing-game.json` |
| [NEW FILE] | `content/quizzes/project-log-analyzer.json` |
| [NEW FILE] | `content/quizzes/project-password-generator.json` |
| [UPDATED] | `content/quizzes/project-tip-calculator.json` |
| [UPDATED] | `content/quizzes/project-todo-list.json` |
| [UPDATED] | `content/quizzes/project-word-stats.json` |
| [NEW FILE] | `content/quizzes/random-module.json` |
| [NEW FILE] | `content/quizzes/recursion.json` |
| [NEW FILE] | `content/quizzes/regex-advanced.json` |
| [NEW FILE] | `content/quizzes/regex-basics.json` |
| [UPDATED] | `content/quizzes/scope-recursion.json` |
| [UPDATED] | `content/quizzes/sets-dicts.json` |
| [NEW FILE] | `content/quizzes/sets.json` |
| [NEW FILE] | `content/quizzes/specialized-collections.json` |
| [NEW FILE] | `content/quizzes/string-methods.json` |
| [UPDATED] | `content/quizzes/strings.json` |
| [UPDATED] | `content/quizzes/syntax-comments.json` |
| [NEW FILE] | `content/quizzes/try-except-blocks.json` |
| [UPDATED] | `content/quizzes/tuples.json` |
| [NEW FILE] | `content/quizzes/type-annotations.json` |
| [NEW FILE] | `content/quizzes/variable-arguments.json` |
| [UPDATED] | `content/quizzes/variables-constants.json` |
| [UPDATED] | `content/quizzes/what-is-python.json` |
| [UPDATED] | `content/quizzes/while-break-continue.json` |
| [UPDATED] | `content/reference/builtin.json` |
| [UPDATED] | `content/reference/file.json` |
| [UPDATED] | `content/related-references.json` |
| [UPDATED] | `content/validate_content.py` |
| [UPDATED] | `custom-worker.mjs` |
| [NEW FILE] | `docs/ACCESSIBILITY_REPORT.md` |
| [NEW FILE] | `docs/ALERTING_RULES.md` |
| [UPDATED] | `docs/API_CONTRACTS.md` |
| [NEW FILE] | `docs/API_REFERENCE.md` |
| [UPDATED] | `docs/architecture/current-state.md` |
| [UPDATED] | `docs/ARCHITECTURE.md` |
| [UPDATED] | `docs/audit/architecture-audit.md` |
| [UPDATED] | `docs/audit/performance-audit.md` |
| [UPDATED] | `docs/audit/security-audit.md` |
| [UPDATED] | `docs/audit/ui-ux-audit.md` |
| [UPDATED] | `docs/AUTHENTICATION_AND_SECURITY.md` |
| [NEW FILE] | `docs/CACHING_STRATEGY.md` |
| [UPDATED] | `docs/CHANGED_FILES.md` |
| [UPDATED] | `docs/CLOUDFLARE_DEPLOYMENT.md` |
| [UPDATED] | `docs/COMPLETE_UPDATED_FILES.md` |
| [UPDATED] | `docs/CONTENT_AND_LEARNING_ENGINE.md` |
| [NEW FILE] | `docs/coverage-policy.svg` |
| [NEW FILE] | `docs/COVERAGE_POLICY.md` |
| [UPDATED] | `docs/CREDENTIAL_ROTATION.md` |
| [NEW FILE] | `docs/D1_READ_QUOTA_STATUS.md` |
| [NEW FILE] | `docs/D1_READ_REPLICAS.md` |
| [UPDATED] | `docs/DATA_IMPORT.md` |
| [NEW FILE] | `docs/DATA_RETENTION.md` |
| [UPDATED] | `docs/DATABASE_AND_MIGRATIONS.md` |
| [NEW FILE] | `docs/DATABASE_PERFORMANCE.md` |
| [UPDATED] | `docs/decision-log.md` |
| [NEW FILE] | `docs/DEPENDENCY_MANAGEMENT.md` |
| [UPDATED] | `docs/DEPLOYMENT_CHECKLIST.md` |
| [UPDATED] | `docs/DEVELOPER_GUIDE.md` |
| [NEW FILE] | `docs/evidence/accessibility-console.txt` |
| [NEW FILE] | `docs/evidence/accessibility-results.json` |
| [NEW FILE] | `docs/evidence/d1-row-reads.json` |
| [NEW FILE] | `docs/evidence/database-benchmark.json` |
| [NEW FILE] | `docs/evidence/lighthouse-home-prod.report.html` |
| [NEW FILE] | `docs/evidence/lighthouse-home-prod.report.json` |
| [NEW FILE] | `docs/evidence/lighthouse-home.report.html` |
| [NEW FILE] | `docs/evidence/lighthouse-home.report.json` |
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
| [NEW FILE] | `docs/evidence/v176-output-batching.json` |
| [NEW FILE] | `docs/evidence/v176-runner-assets.json` |
| [NEW FILE] | `docs/evidence/v176-runner-input-native.json` |
| [NEW FILE] | `docs/evidence/v190-output-batching.json` |
| [UPDATED] | `docs/IMPLEMENTATION_AUTH.md` |
| [UPDATED] | `docs/IMPLEMENTATION_RUNNER.md` |
| [UPDATED] | `docs/IMPLEMENTATION_STORAGE.md` |
| [NEW FILE] | `docs/INCIDENT_RESPONSE.md` |
| [UPDATED] | `docs/INDEX.md` |
| [NEW FILE] | `docs/MIGRATION_ROLLBACK.md` |
| [UPDATED] | `docs/MIGRATION_RUNBOOK.md` |
| [UPDATED] | `docs/modernization-plan.md` |
| [NEW FILE] | `docs/monitoring/pingdom-check.json` |
| [UPDATED] | `docs/OBSERVABILITY_RUNBOOK.md` |
| [NEW FILE] | `docs/P2_DOMAIN_REFACTOR.md` |
| [NEW FILE] | `docs/P2_FRONTEND.md` |
| [NEW FILE] | `docs/P2_IMPLEMENTATION.md` |
| [NEW FILE] | `docs/P2_PRIVACY_AND_OPERATIONS.md` |
| [NEW FILE] | `docs/PERFORMANCE_IMPROVEMENTS.md` |
| [NEW FILE] | `docs/POST_LAUNCH_VALIDATION.md` |
| [NEW FILE] | `docs/PRIVACY_IMPACT_ASSESSMENT.md` |
| [UPDATED] | `docs/READINESS_REPORT.md` |
| [NEW FILE] | `docs/RELEASE_NOTES_SINCE_1_5.md` |
| [UPDATED] | `docs/SECURITY_AUDIT_SUMMARY.md` |
| [UPDATED] | `docs/STORAGE_AND_R2.md` |
| [UPDATED] | `docs/SYNTHETIC_SEEDING.md` |
| [UPDATED] | `docs/TESTING_EVIDENCE.md` |
| [NEW FILE] | `docs/UPLOAD_FORMATS_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_1_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_2_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_3_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_4_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_5_UPDATE.md` |
| [NEW FILE] | `docs/V1_7_6_UPDATE.md` |
| [NEW FILE] | `docs/V1_9_0_UPDATE.md` |
| [UPDATED] | `docs/VERIFICATION_REPORT.md` |
| [NEW FILE] | `docs/VERSION_LOG.md` |
| [UPDATED] | `docs/WORKER_RUNTIME_SMOKE.md` |
| [UPDATED] | `eslint.config.mjs` |
| [UPDATED] | `MANIFEST.md` |
| [UPDATED] | `migrations/0001_initial_schema.sql` |
| [UPDATED] | `migrations/0009_auth_security.sql` |
| [NEW FILE] | `migrations/0014_performance_indexes.sql` |
| [NEW FILE] | `migrations/0015_summary_tables.sql` |
| [NEW FILE] | `migrations/0016_read_budget.sql` |
| [NEW FILE] | `migrations/0017_quiz_xp_awards.sql` |
| [NEW FILE] | `migrations/0018_xp_and_timers.sql` |
| [NEW FILE] | `migrations/0019_quiz_indexes_and_rewards.sql` |
| [NEW FILE] | `migrations/0020_user_font_preferences.sql` |
| [NEW FILE] | `migrations/0021_clear_previous_notifications.sql` |
| [NEW FILE] | `migrations/0022_backup_and_reset_progress.sql` |
| [NEW FILE] | `migrations/0023_force_name_change.sql` |
| [NEW FILE] | `migrations/0024_first_attempt_quiz_xp.sql` |
| [NEW FILE] | `migrations/0025_performance_indexes_2.sql` |
| [NEW FILE] | `migrations/rollback/0014_performance_indexes.sql` |
| [NEW FILE] | `migrations/rollback/0015_summary_tables.sql` |
| [NEW FILE] | `migrations/rollback/0016_read_budget.sql` |
| [NEW FILE] | `migrations/rollback/0022_restore_progress.sql` |
| [NEW FILE] | `migrations/rollback/0025_performance_indexes_2.sql` |
| [UPDATED] | `next.config.ts` |
| [NEW FILE] | `openapi.yaml` |
| [UPDATED] | `package.json` |
| [NEW FILE] | `playwright.a11y.config.ts` |
| [UPDATED] | `playwright.config.ts` |
| [UPDATED] | `pnpm-lock.yaml` |
| [UPDATED] | `pnpm-workspace.yaml` |
| [UPDATED] | `public/_headers` |
| [NEW FILE] | `public/llms.txt` |
| [UPDATED] | `README.md` |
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
| [UPDATED] | `runner/wrangler.jsonc` |
| [NEW FILE] | `script/analyze-bundle.ts` |
| [NEW FILE] | `script/analyze-coverage.ts` |
| [NEW FILE] | `script/apply-ladder-learning.ts` |
| [NEW FILE] | `script/benchmark-d1-reads.mjs` |
| [NEW FILE] | `script/benchmark-database.ts` |
| [NEW FILE] | `script/benchmark-output-batching.ts` |
| [UPDATED] | `script/clean-build.mjs` |
| [UPDATED] | `script/content.mjs` |
| [NEW FILE] | `script/convert-enriched-to-blocks.ts` |
| [NEW FILE] | `script/coverage-policy.mjs` |
| [UPDATED] | `script/deploy.mjs` |
| [UPDATED] | `script/e2e-server.mjs` |
| [NEW FILE] | `script/fixtures/d1-read-queries.json` |
| [NEW FILE] | `script/generate-sbom.sh` |
| [UPDATED] | `script/import-sqlite.ts` |
| [NEW FILE] | `script/install-security-tools.py` |
| [NEW FILE] | `script/merge-enriched.ts` |
| [UPDATED] | `script/migrate-local.ts` |
| [UPDATED] | `script/migrations.ts` |
| [UPDATED] | `script/monitor.mjs` |
| [NEW FILE] | `script/purge-curriculum.ts` |
| [UPDATED] | `script/release.py` |
| [NEW FILE] | `script/render-release-codebook.py` |
| [NEW FILE] | `script/scan-secrets.py` |
| [NEW FILE] | `script/security-tools.lock.json` |
| [UPDATED] | `script/seed-d1.ts` |
| [UPDATED] | `script/seed-learners.ts` |
| [UPDATED] | `script/seed-safety.ts` |
| [UPDATED] | `script/seed.ts` |
| [NEW FILE] | `script/smoke-runner-assets.mjs` |
| [UPDATED] | `script/smoke-worker.mjs` |
| [NEW FILE] | `script/test-runner-input.mjs` |
| [NEW FILE] | `script/titles-map.ts` |
| [NEW FILE] | `script/update-lesson-titles.ts` |
| [NEW FILE] | `script/validate-sbom.mjs` |
| [UPDATED] | `script/verify-readiness.mjs` |
| [UPDATED] | `src/actions/quiz-submit.ts` |
| [NEW FILE] | `src/app/_logs/page.tsx` |
| [NEW FILE] | `src/app/account/loading.tsx` |
| [UPDATED] | `src/app/account/page.tsx` |
| [UPDATED] | `src/app/achievements/page.tsx` |
| [UPDATED] | `src/app/actions/admin.ts` |
| [UPDATED] | `src/app/actions/auth.ts` |
| [UPDATED] | `src/app/actions/feedback.ts` |
| [UPDATED] | `src/app/actions/files.ts` |
| [NEW FILE] | `src/app/actions/font-size.ts` |
| [UPDATED] | `src/app/actions/learn.ts` |
| [UPDATED] | `src/app/actions/notifications.ts` |
| [UPDATED] | `src/app/actions/playground.ts` |
| [NEW FILE] | `src/app/actions/timer.ts` |
| [NEW FILE] | `src/app/admin/activity/loading.tsx` |
| [UPDATED] | `src/app/admin/activity/page.tsx` |
| [NEW FILE] | `src/app/admin/feedback/loading.tsx` |
| [UPDATED] | `src/app/admin/feedback/page.tsx` |
| [UPDATED] | `src/app/admin/files/page.tsx` |
| [UPDATED] | `src/app/admin/layout.tsx` |
| [NEW FILE] | `src/app/admin/learners/loading.tsx` |
| [UPDATED] | `src/app/admin/learners/page.tsx` |
| [UPDATED] | `src/app/admin/notifications/page.tsx` |
| [UPDATED] | `src/app/admin/page.tsx` |
| [UPDATED] | `src/app/admin/recovery/page.tsx` |
| [NEW FILE] | `src/app/admin/reports/page.tsx` |
| [NEW FILE] | `src/app/admin/users/[id]/loading.tsx` |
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
| [NEW FILE] | `src/app/bookmarks/page.tsx` |
| [UPDATED] | `src/app/certificate/page.tsx` |
| [UPDATED] | `src/app/certificate/verify/[id]/page.tsx` |
| [UPDATED] | `src/app/certificate/verify/page.tsx` |
| [UPDATED] | `src/app/cheatsheet/[id]/page.tsx` |
| [NEW FILE] | `src/app/cheatsheets/loading.tsx` |
| [NEW FILE] | `src/app/course/loading.tsx` |
| [UPDATED] | `src/app/course/page.tsx` |
| [UPDATED] | `src/app/dashboard/loading.tsx` |
| [UPDATED] | `src/app/dashboard/page.tsx` |
| [NEW FILE] | `src/app/docs/loading.tsx` |
| [UPDATED] | `src/app/docs/page.tsx` |
| [UPDATED] | `src/app/error.tsx` |
| [UPDATED] | `src/app/exam/final/page.tsx` |
| [UPDATED] | `src/app/exam/module/[id]/page.tsx` |
| [UPDATED] | `src/app/files/page.tsx` |
| [NEW FILE] | `src/app/flashcards/loading.tsx` |
| [UPDATED] | `src/app/forgot/page.tsx` |
| [UPDATED] | `src/app/global-error.tsx` |
| [UPDATED] | `src/app/globals.css` |
| [UPDATED] | `src/app/layout.tsx` |
| [NEW FILE] | `src/app/leaderboard/loading.tsx` |
| [UPDATED] | `src/app/leaderboard/page.tsx` |
| [UPDATED] | `src/app/lesson/[id]/page.tsx` |
| [UPDATED] | `src/app/module/[id]/page.tsx` |
| [UPDATED] | `src/app/not-found.tsx` |
| [UPDATED] | `src/app/notes/page.tsx` |
| [NEW FILE] | `src/app/notifications/loading.tsx` |
| [UPDATED] | `src/app/notifications/page.tsx` |
| [UPDATED] | `src/app/page.tsx` |
| [NEW FILE] | `src/app/playground/loading.tsx` |
| [UPDATED] | `src/app/playground/page.tsx` |
| [UPDATED] | `src/app/practice/[moduleId]/page.tsx` |
| [NEW FILE] | `src/app/practice/loading.tsx` |
| [UPDATED] | `src/app/practice/page.tsx` |
| [UPDATED] | `src/app/privacy/page.tsx` |
| [UPDATED] | `src/app/quiz/[lessonId]/page.tsx` |
| [NEW FILE] | `src/app/quizzes/loading.tsx` |
| [UPDATED] | `src/app/quizzes/page.tsx` |
| [UPDATED] | `src/app/reference/[category]/[id]/page.tsx` |
| [NEW FILE] | `src/app/reference/loading.tsx` |
| [UPDATED] | `src/app/reference/page.tsx` |
| [UPDATED] | `src/app/review/page.tsx` |
| [UPDATED] | `src/app/robots.ts` |
| [UPDATED] | `src/app/saved/page.tsx` |
| [NEW FILE] | `src/app/search/loading.tsx` |
| [UPDATED] | `src/app/search/page.tsx` |
| [UPDATED] | `src/app/signin/page.tsx` |
| [UPDATED] | `src/app/signup/page.tsx` |
| [UPDATED] | `src/app/sitemap.ts` |
| [UPDATED] | `src/app/terms/page.tsx` |
| [NEW FILE] | `src/app/xp/page.tsx` |
| [NEW FILE] | `src/components/active-sessions-card.tsx` |
| [NEW FILE] | `src/components/active-timer-bar.tsx` |
| [UPDATED] | `src/components/admin-charts.tsx` |
| [UPDATED] | `src/components/admin-confirm-modal.tsx` |
| [NEW FILE] | `src/components/admin-edit-name-modal.tsx` |
| [UPDATED] | `src/components/admin-edit-username-modal.tsx` |
| [UPDATED] | `src/components/admin-feedback-image.tsx` |
| [UPDATED] | `src/components/admin-feedback-solution-modal.tsx` |
| [UPDATED] | `src/components/admin-file-actions.tsx` |
| [UPDATED] | `src/components/admin-leaderboard-toggle.tsx` |
| [UPDATED] | `src/components/admin-learners-table.tsx` |
| [UPDATED] | `src/components/admin-notification-delete.tsx` |
| [UPDATED] | `src/components/admin-notification-form.tsx` |
| [NEW FILE] | `src/components/admin-quarantined-files.tsx` |
| [UPDATED] | `src/components/admin-sidebar.tsx` |
| [UPDATED] | `src/components/admin-user-actions.tsx` |
| [UPDATED] | `src/components/auth-form.tsx` |
| [NEW FILE] | `src/components/back-to-top.tsx` |
| [UPDATED] | `src/components/blocks.tsx` |
| [NEW FILE] | `src/components/canonical-url.tsx` |
| [UPDATED] | `src/components/change-password-form.tsx` |
| [NEW FILE] | `src/components/cheatsheet-timer.tsx` |
| [UPDATED] | `src/components/client-date.tsx` |
| [UPDATED] | `src/components/code.tsx` |
| [UPDATED] | `src/components/confirm-modal.tsx` |
| [UPDATED] | `src/components/crumbs.tsx` |
| [UPDATED] | `src/components/daily-goal-form.tsx` |
| [NEW FILE] | `src/components/dashboard/activity-heatmap.tsx` |
| [NEW FILE] | `src/components/dashboard/recent-quiz-attempts.tsx` |
| [NEW FILE] | `src/components/dashboard/section-skeleton.tsx` |
| [NEW FILE] | `src/components/delete-account-form.tsx` |
| [UPDATED] | `src/components/docs-client.tsx` |
| [NEW FILE] | `src/components/drive-refresh.tsx` |
| [UPDATED] | `src/components/feedback-button.tsx` |
| [UPDATED] | `src/components/file-list.tsx` |
| [UPDATED] | `src/components/file-report-control.tsx` |
| [UPDATED] | `src/components/file-uploader.tsx` |
| [UPDATED] | `src/components/flashcard-deck.tsx` |
| [NEW FILE] | `src/components/font-size-control.tsx` |
| [NEW FILE] | `src/components/font-size-provider.tsx` |
| [NEW FILE] | `src/components/force-name-change-banner.tsx` |
| [NEW FILE] | `src/components/force-password-change-modal.tsx` |
| [UPDATED] | `src/components/forgot-form.tsx` |
| [NEW FILE] | `src/components/google-mark.tsx` |
| [UPDATED] | `src/components/home-logo-link.tsx` |
| [NEW FILE] | `src/components/learning-refresh.tsx` |
| [UPDATED] | `src/components/lesson-client.tsx` |
| [NEW FILE] | `src/components/lesson-v2-view.tsx` |
| [NEW FILE] | `src/components/lesson-v3-view.tsx` |
| [UPDATED] | `src/components/module-labs.tsx` |
| [UPDATED] | `src/components/nav-dropdown.tsx` |
| [NEW FILE] | `src/components/nav-scroll-hide.tsx` |
| [UPDATED] | `src/components/nav.tsx` |
| [UPDATED] | `src/components/note-editor.tsx` |
| [UPDATED] | `src/components/notification-bell.tsx` |
| [UPDATED] | `src/components/notifications-page-client.tsx` |
| [NEW FILE] | `src/components/page-visit-tracker.tsx` |
| [UPDATED] | `src/components/password-rules.tsx` |
| [UPDATED] | `src/components/phone-form.tsx` |
| [UPDATED] | `src/components/playground-client.tsx` |
| [UPDATED] | `src/components/practice.tsx` |
| [NEW FILE] | `src/components/privacy-contact.tsx` |
| [UPDATED] | `src/components/profile-form.tsx` |
| [NEW FILE] | `src/components/python-code.tsx` |
| [UPDATED] | `src/components/quiz-runner.tsx` |
| [UPDATED] | `src/components/quiz.tsx` |
| [UPDATED] | `src/components/review-session.tsx` |
| [UPDATED] | `src/components/save-button.tsx` |
| [UPDATED] | `src/components/saved-list.tsx` |
| [UPDATED] | `src/components/search-typewriter.tsx` |
| [UPDATED] | `src/components/security-questions-form.tsx` |
| [UPDATED] | `src/components/share-modal.tsx` |
| [UPDATED] | `src/components/signup-benefits.tsx` |
| [NEW FILE] | `src/components/terminal-text.tsx` |
| [UPDATED] | `src/components/terminal-typing.tsx` |
| [UPDATED] | `src/components/ui/button.tsx` |
| [UPDATED] | `src/components/ui/dialog.tsx` |
| [UPDATED] | `src/components/ui/input.tsx` |
| [NEW FILE] | `src/components/ui/toast.tsx` |
| [NEW FILE] | `src/components/ui/toaster.tsx` |
| [NEW FILE] | `src/components/ui/use-toast.ts` |
| [UPDATED] | `src/components/ui.tsx` |
| [UPDATED] | `src/components/user-handle.tsx` |
| [UPDATED] | `src/components/user-nav-dropdown.tsx` |
| [NEW FILE] | `src/components/xp-timer-banner.tsx` |
| [NEW FILE] | `src/components/xp-toast.tsx` |
| [UPDATED] | `src/content/bundle.json` |
| [UPDATED] | `src/content/changelog.json` |
| [UPDATED] | `src/content/index.ts` |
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
| [NEW FILE] | `src/hooks/use-debounced-value.ts` |
| [NEW FILE] | `src/hooks/use-xp-timer.ts` |
| [NEW FILE] | `src/jobs/update-summaries.ts` |
| [NEW FILE] | `src/lib/account-erasure.ts` |
| [UPDATED] | `src/lib/achievements.ts` |
| [NEW FILE] | `src/lib/api-context.ts` |
| [UPDATED] | `src/lib/assessment-contract.ts` |
| [UPDATED] | `src/lib/assessment.ts` |
| [UPDATED] | `src/lib/auth-navigation.ts` |
| [UPDATED] | `src/lib/auth-security.ts` |
| [NEW FILE] | `src/lib/cache-invalidation.ts` |
| [NEW FILE] | `src/lib/cache-strategy.ts` |
| [UPDATED] | `src/lib/certificates.ts` |
| [NEW FILE] | `src/lib/database-request-context.ts` |
| [UPDATED] | `src/lib/date.ts` |
| [NEW FILE] | `src/lib/debounce.ts` |
| [NEW FILE] | `src/lib/document-save-queue.ts` |
| [NEW FILE] | `src/lib/drive-refresh.ts` |
| [UPDATED] | `src/lib/editor.ts` |
| [NEW FILE] | `src/lib/faq.ts` |
| [UPDATED] | `src/lib/feedback-validation.ts` |
| [NEW FILE] | `src/lib/font-size.ts` |
| [NEW FILE] | `src/lib/learning-refresh.ts` |
| [NEW FILE] | `src/lib/level-tiers.tsx` |
| [NEW FILE] | `src/lib/logging.ts` |
| [NEW FILE] | `src/lib/names.ts` |
| [NEW FILE] | `src/lib/nav-scroll.ts` |
| [UPDATED] | `src/lib/observability.ts` |
| [NEW FILE] | `src/lib/output-batcher.ts` |
| [NEW FILE] | `src/lib/public-curriculum.ts` |
| [UPDATED] | `src/lib/python-worker-bridge.ts` |
| [UPDATED] | `src/lib/python.ts` |
| [UPDATED] | `src/lib/queries.ts` |
| [UPDATED] | `src/lib/rate-limit.ts` |
| [UPDATED] | `src/lib/recovery.ts` |
| [UPDATED] | `src/lib/scoring.ts` |
| [UPDATED] | `src/lib/security-headers.ts` |
| [NEW FILE] | `src/lib/seo.ts` |
| [UPDATED] | `src/lib/session.ts` |
| [UPDATED] | `src/lib/storage-accounting.ts` |
| [UPDATED] | `src/lib/storage.ts` |
| [NEW FILE] | `src/lib/timer/coordinator.ts` |
| [UPDATED] | `src/lib/upload-stream.ts` |
| [NEW FILE] | `src/lib/use-auto-dismiss.ts` |
| [UPDATED] | `src/lib/utils.ts` |
| [UPDATED] | `src/lib/version.ts` |
| [NEW FILE] | `src/lib/xp/contracts.ts` |
| [NEW FILE] | `src/lib/xp/service.ts` |
| [UPDATED] | `src/middleware.ts` |
| [NEW FILE] | `tests/accessibility-tokens.test.ts` |
| [NEW FILE] | `tests/accessibility.test.ts` |
| [UPDATED] | `tests/account-recovery-queries.test.ts` |
| [UPDATED] | `tests/admin-username.test.ts` |
| [NEW FILE] | `tests/api-catalog.test.ts` |
| [NEW FILE] | `tests/api-context.test.ts` |
| [UPDATED] | `tests/assessment-security.test.ts` |
| [UPDATED] | `tests/auth-security.test.ts` |
| [NEW FILE] | `tests/back-to-top.test.ts` |
| [NEW FILE] | `tests/binding-matrix.test.ts` |
| [NEW FILE] | `tests/cache-strategy.test.ts` |
| [NEW FILE] | `tests/content-sanitizer.test.ts` |
| [NEW FILE] | `tests/coverage-gate.test.ts` |
| [NEW FILE] | `tests/critical-paths.test.ts` |
| [NEW FILE] | `tests/curriculum-route.test.ts` |
| [NEW FILE] | `tests/d1-sessions.test.ts` |
| [UPDATED] | `tests/database-atomicity.test.ts` |
| [UPDATED] | `tests/database-d1.integration.test.ts` |
| [UPDATED] | `tests/database-scaling.test.ts` |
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
| [NEW FILE] | `tests/db-failure.test.ts` |
| [NEW FILE] | `tests/debounce.test.ts` |
| [NEW FILE] | `tests/document-save-queue.test.ts` |
| [NEW FILE] | `tests/drive-refresh.test.ts` |
| [UPDATED] | `tests/e2e/accounts.spec.ts` |
| [NEW FILE] | `tests/e2e/admin-sidebar.spec.ts` |
| [UPDATED] | `tests/e2e/admin.spec.ts` |
| [NEW FILE] | `tests/e2e/execution-smoothness.spec.ts` |
| [UPDATED] | `tests/e2e/helpers.ts` |
| [UPDATED] | `tests/e2e/learning.spec.ts` |
| [NEW FILE] | `tests/e2e/nav-scroll.spec.ts` |
| [UPDATED] | `tests/e2e/playground.spec.ts` |
| [UPDATED] | `tests/e2e/profile.spec.ts` |
| [UPDATED] | `tests/e2e/public.spec.ts` |
| [NEW FILE] | `tests/e2e/quiz-feedback.spec.ts` |
| [NEW FILE] | `tests/editor-loader.test.ts` |
| [UPDATED] | `tests/feedback-fixes.test.ts` |
| [UPDATED] | `tests/file-sharing.test.ts` |
| [NEW FILE] | `tests/health-route.test.ts` |
| [NEW FILE] | `tests/integration/account-erasure.test.ts` |
| [UPDATED] | `tests/leaderboard-admin.test.ts` |
| [NEW FILE] | `tests/learning-refresh.test.ts` |
| [NEW FILE] | `tests/lesson-v3-toggle.test.ts` |
| [NEW FILE] | `tests/lesson-xp.test.ts` |
| [NEW FILE] | `tests/link-integrity.test.ts` |
| [NEW FILE] | `tests/logging.test.ts` |
| [UPDATED] | `tests/migration-backfill.test.ts` |
| [UPDATED] | `tests/migration-fresh.test.ts` |
| [NEW FILE] | `tests/names.test.ts` |
| [NEW FILE] | `tests/nav-scroll-hide.test.ts` |
| [NEW FILE] | `tests/notification-read-cost.test.ts` |
| [UPDATED] | `tests/notifications.test.ts` |
| [NEW FILE] | `tests/output-batcher.test.ts` |
| [NEW FILE] | `tests/p2-database-summaries.test.ts` |
| [UPDATED] | `tests/password.test.ts` |
| [UPDATED] | `tests/playground-save.test.ts` |
| [UPDATED] | `tests/practice-content.test.ts` |
| [NEW FILE] | `tests/presentation-helpers.test.ts` |
| [NEW FILE] | `tests/python-client.test.ts` |
| [NEW FILE] | `tests/python-code.test.tsx` |
| [UPDATED] | `tests/python-isolation.test.ts` |
| [UPDATED] | `tests/query-efficiency.test.ts` |
| [NEW FILE] | `tests/quiz-economy.test.ts` |
| [NEW FILE] | `tests/quiz-feedback.test.tsx` |
| [NEW FILE] | `tests/r2-failure.test.ts` |
| [NEW FILE] | `tests/rate-budgets.test.ts` |
| [UPDATED] | `tests/rate-limit.test.ts` |
| [NEW FILE] | `tests/read-budget.test.ts` |
| [NEW FILE] | `tests/recent-auth.test.ts` |
| [UPDATED] | `tests/recovery.test.ts` |
| [UPDATED] | `tests/runner/isolation.spec.ts` |
| [NEW FILE] | `tests/runner/performance.spec.ts` |
| [NEW FILE] | `tests/runner-assets.test.ts` |
| [NEW FILE] | `tests/runner-frame.test.ts` |
| [NEW FILE] | `tests/runner-output.test.ts` |
| [NEW FILE] | `tests/security/account-erasure-action.test.ts` |
| [UPDATED] | `tests/security/feedback-action.test.ts` |
| [UPDATED] | `tests/security/headers.test.ts` |
| [UPDATED] | `tests/seed-safety.test.ts` |
| [NEW FILE] | `tests/seo.test.ts` |
| [UPDATED] | `tests/site-pages.test.ts` |
| [NEW FILE] | `tests/sitemap.test.ts` |
| [NEW FILE] | `tests/skeletons.test.ts` |
| [UPDATED] | `tests/storage-accounting.integration.test.ts` |
| [UPDATED] | `tests/storage-r2.test.ts` |
| [UPDATED] | `tests/storage-safety.test.ts` |
| [NEW FILE] | `tests/structured-data.test.ts` |
| [NEW FILE] | `tests/study-timer.test.ts` |
| [UPDATED] | `tests/telemetry-route.test.ts` |
| [NEW FILE] | `tests/ui-preferences-timer.test.ts` |
| [NEW FILE] | `tests/upload-formats.test.ts` |
| [UPDATED] | `tests/upload-stream.security.test.ts` |
| [NEW FILE] | `tests/user-session-and-progress-reset.test.ts` |
| [UPDATED] | `tests/validation.test.ts` |
| [NEW FILE] | `tests/xp-contracts-and-rules.test.ts` |
| [UPDATED] | `vitest.config.mts` |
| [UPDATED] | `wrangler.jsonc` |
