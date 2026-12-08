# Incident response runbook

Audit reference: §8 monitoring, §9 recovery and §10 privacy. These procedures are operator instructions. This repository has not deployed an external pager, granted production access or run a hosted disaster-recovery drill.

## Ownership and severity

Before launch assign a primary/on-call backup, incident commander, technical responder and communications approver. A small team may combine roles, but one person owns the timeline and restoration decision. Maintain the contact roster privately; never put phone numbers, health bearers or API tokens in incident logs.

| Severity | Examples | Initial action |
|---|---|---|
| SEV1 | Unauthorized data access, leaked live credential, widespread auth/assessment corruption, sustained application unavailability | Page operator immediately, stop rollout, contain affected access/writes and preserve minimal evidence. |
| SEV2 | D1 overload, storage unavailable, failed deletion backlog, runner unavailable across browsers | Page if sustained or affecting a live class; contain feature pressure and investigate dependencies. |
| SEV3 | Isolated noncritical error or measured performance regression | Triage with owner and deadline; do not hide it by reducing alert coverage. |

Record UTC start, environment, deployed version, safe request UUID, affected route class, status ratio and measured symptoms. Do not collect request bodies, learner source, passwords, OTPs, session cookies or raw OAuth URLs. A sanitized request ID and exact release are enough to correlate private debugging records.

## First ten minutes

1. Verify from an independent probe: public liveness, then protected readiness using its secret header. Check native Workers traffic/error analytics; sampled application logs are not an error-rate denominator.
2. Identify change timing and scope: application, runner, D1 migration, secret/provider, Cron or DNS. Stop concurrent deploys. Check current Cloudflare/provider status through their official status channel.
3. Contain the failing path. Apply scoped edge controls for abuse; use a reviewed `STORAGE_PAUSED=true` rollout for new storage writes; drain in-flight reservations. Do not turn off rate limiting, ACLs, CSP, atomic scoring or quota enforcement to make a health check green.
4. Keep diagnostic data minimal and restricted. Take a database recovery point and inventory before any destructive repair. For a credential incident follow [CREDENTIAL_ROTATION.md](CREDENTIAL_ROTATION.md); opaque session invalidation is a database operation, not a fictitious `SESSION_SECRET` rotation.
5. Assign the next update time and evaluate safe Worker rollback. If data integrity or privacy is uncertain, stay contained while investigating.

## Scenario actions

| Incident | Inspect | Contain / recover | Acceptance before reopening |
|---|---|---|---|
| D1 quota, overload or query latency | Native row reads/writes, duration, CPU, request rate; current migrations/index plans; job lease conflicts | Throttle abusive edge paths, avoid broad refresh loops, postpone nonessential aggregation. Restore a compatible last known good Worker if a release caused the regression. Approve capacity changes separately; replicas distribute eligible reads but do not fix expensive primary writes. | Representative auth and learning writes complete; p95/p99 and error ratios recover; summary jobs bounded; no stale authorization path. |
| R2 retained bytes or operation budget | Protected readiness, monthly counters, actual bucket inventory/billing, pending reservations and dead letters | Pause new writes, investigate external writers/orphans, retry confirmed cleanup. Increase approved resource capacity or adjust reviewed policy only after billing/inventory reconciliation. Do not delete counters or bypass admission. | Verified inventory agrees with reservations/live/deleting objects; controlled synthetic upload/download/version conflict/revoke succeeds. |
| High 5xx / Worker 1102 | Release-specific errors, CPU/memory, native D1 status, correlation IDs and private source maps | Roll back compatible executable code or disable the specific affected feature; keep security schema. A public liveness 200 alone does not show recovery. | Readiness and full critical journeys pass, error ratio and tail latency remain stable for the observed interval. |
| OAuth/SMS failure | Configuration, callback origins, provider dashboard delivery/error classes and budgets | Fail closed; retain password/available recovery alternatives. Rotate a compromised provider credential and revoke affected one-time/session proofs. Never log or manually publish OTPs. | Synthetic provider flow reaches the intended account and wrong/replayed state/proofs fail. |
| Runner asset/CSP failure | Independent runner health/assets, digest, exact origins, browser CSP console in a controlled test | Roll back runner assets and app together when contracts changed. Keep isolation; never fall back to executing Python in the app origin. | Real browser code/Stop/timeout/interactive input tests pass on supported target browsers. |
| Erasure/privacy cleanup failure | Durable outbox oldest-due/dead-letter records, feedback retention age, recent deletion obligations | Preserve revoked access, page deletion owner and retry the real object failure. Keep capacity charged and backup replay obligations open. Do not declare success because metadata disappeared. | Objects actually removed; account-linked feedback/credentials/summaries gone; recovery journal updated; applicable request handled. |
| Summary/cache inconsistency | Canonical verified XP and source progress, summary revision/job result, current eligibility | Use primary authoritative reads, expire only public metadata when needed, rebuild bounded summaries under a lease. Public curriculum caches never contain account data. | Source/derived comparison passes and deleted/excluded users are absent; no legacy scores restored. |

## Rollback decision

```mermaid
flowchart TD
  I["Incident confirmed"] --> C{"Recent compatible release?"}
  C -->|"Yes"| R["Roll back Worker"]
  C -->|"No / schema risk"| F["Contain and repair forward"]
  R --> V["Verify data and journeys"]
  F --> V
  V --> O["Reopen with monitoring"]
```

Keep 0014/0015 additive schema during a compatible code rollback. D1 restore/R2 recovery is a separate incident decision with deletion/revocation replay. [MIGRATION_ROLLBACK.md](MIGRATION_ROLLBACK.md) explains each migration; [MIGRATION_RUNBOOK.md](MIGRATION_RUNBOOK.md) lists the original containment requirements. The old audited insecure Worker is never the rollback target.

## Communications drafts

These drafts require incident-specific facts and human approval. They are not automatically sent by code.

**Initial status:** “We are investigating a problem affecting [feature] since [UTC time]. [Known learner impact]. We have [confirmed containment action]. Our next update will be at [UTC time]. Please keep local copies of unsaved work.”

**Progress update:** “The issue is isolated to [confirmed component]. [What works / affected scope]. We are [specific recovery action]. We have not yet confirmed [material uncertainty]. Next update: [UTC time].”

**Resolved:** “Service was restored at [UTC time]. We verified [specific journeys] and are monitoring [signals]. [Confirmed data impact, or explicitly that investigation continues]. Contact [published support channel] if you still experience [symptom].”

**Privacy/security notification draft:** “We identified [confirmed event] on [date]. The information affected was [confirmed categories]; [known scope]. We have [containment/remediation]. Please [necessary user action]. For questions contact [verified contact].” Determine recipients, timing and mandatory notices with the responsible operator/adviser; do not invent a statutory deadline or claim no exposure before investigation supports it.

## Recovery and review

Observe native errors, tail latency, D1 cost, storage admission, auth provider results and job age through the chosen stabilization interval. Verify the hourly Cron, including the first run after midnight UTC, which finalizes the previous day. The following day review missed notifications, delayed deletions and derived-stat reconciliation, not merely the public home page.

Within the agreed review window record timeline, cause, user/data impact, triggering change, detection gap, measured RTO/RPO, mitigation and one owner/deadline per corrective action. Preserve only necessary sanitized evidence. Update the relevant test and runbook, rehearse the failure in staging and close the incident only after pending privacy/cleanup obligations have a tracked resolution.
