# PyLabs documentation index — v1.7.6

Use the current implementation and measured evidence for decisions. Historical audits and pre-hardening reports remain available to explain the changes; their older test totals, resource placeholders and product claims are not current acceptance results.

| Area | Current references |
|---|---|
| Release overview and copyable source | [README](../README.md), [release notes since v1.5](RELEASE_NOTES_SINCE_1_5.md), [v1.7.6 update](V1_7_6_UPDATE.md), [v1.7.3 update](V1_7_3_UPDATE.md), [manifest](../MANIFEST.md), [P2 implementation](P2_IMPLEMENTATION.md), [complete files](COMPLETE_UPDATED_FILES.md) |
| Architecture and developer rules | [Architecture](ARCHITECTURE.md), [AGENTS](../AGENTS.md), [developer setup](DEVELOPER_GUIDE.md), [domain refactoring](P2_DOMAIN_REFACTOR.md) |
| Database, sessions and performance | [Database performance](DATABASE_PERFORMANCE.md), [D1 read replication](D1_READ_REPLICAS.md), [migration runbook](MIGRATION_RUNBOOK.md), [rollback procedures](MIGRATION_ROLLBACK.md) |
| Storage and recovery | [Storage implementation](IMPLEMENTATION_STORAGE.md), [legacy import](DATA_IMPORT.md), [retention](DATA_RETENTION.md) |
| Authentication and assessments | [Authentication implementation](IMPLEMENTATION_AUTH.md), [credential rotation](CREDENTIAL_ROTATION.md), [learning engine](CONTENT_AND_LEARNING_ENGINE.md), [assessment implementation](IMPLEMENTATION_ASSESSMENT.md) |
| Browser execution and caching | [Runner isolation](IMPLEMENTATION_RUNNER.md), [cache strategy](CACHING_STRATEGY.md), [frontend changes](P2_FRONTEND.md), [editor assets](THIRD_PARTY_EDITOR_ASSETS.md) |
| HTTP and Server Actions | [API reference](API_REFERENCE.md), [contracts](API_CONTRACTS.md), [OpenAPI](../openapi.yaml) |
| Quality and measured results | [Testing evidence](TESTING_EVIDENCE.md), [performance measurements](PERFORMANCE_IMPROVEMENTS.md), [coverage scope](COVERAGE_POLICY.md), [accessibility](ACCESSIBILITY_REPORT.md), [native Worker checks](WORKER_RUNTIME_SMOKE.md) |
| Deployment and incidents | [Checklist](DEPLOYMENT_CHECKLIST.md), [Cloudflare deployment](CLOUDFLARE_DEPLOYMENT.md), [observability](OBSERVABILITY_RUNBOOK.md), [alert rules](ALERTING_RULES.md), [incident response](INCIDENT_RESPONSE.md) |
| Privacy and institutions | [Data retention](DATA_RETENTION.md), [privacy assessment](PRIVACY_IMPACT_ASSESSMENT.md), [privacy/API changes](P2_PRIVACY_AND_OPERATIONS.md) |
| Dependencies and supply chain | [Dependency management](DEPENDENCY_MANAGEMENT.md), [security fix register](SECURITY_AUDIT_SUMMARY.md), [third-party editor notices](THIRD_PARTY_EDITOR_ASSETS.md) |

Local development uses Node 24 and pnpm 11.19.0. Production uses native Cloudflare bindings; explicit local SQLite/filesystem flags must never be deployed. Existing migrations 0001–0013 remain immutable, followed by P2 migrations 0014/0015, read-budget migration **0016** and quiz-XP migration **0017**. v1.7.6 is a presentation-only patch that adds no migration and requires matching protocol-v3 app/runner components and refreshed clients. See [D1 read-quota status](D1_READ_QUOTA_STATUS.md) for measured costs. D1 has no interactive transaction callback across asynchronous network operations.

Storage capacity is retained bytes, including reservations and pending deletions; it is not a monthly upload-turnover budget. Python runs in an independent-origin disposable browser worker; submitted/saved work can still be stored by the application. Server-scored assessments and self-reported coding practice have different trust levels. The linked runbooks contain the actual contracts and limits.

[VERIFICATION_REPORT.md](VERIFICATION_REPORT.md) and [READINESS_REPORT.md](READINESS_REPORT.md) are explicitly historical September2 reports. Original audit documents under `docs/audit/` and the decision log describe earlier snapshots; use the current audit summary and acceptance record when they disagree with present behavior.
