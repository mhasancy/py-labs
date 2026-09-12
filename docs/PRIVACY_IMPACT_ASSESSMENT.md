# Privacy impact assessment — P2 engineering record

Audit reference: §10 “Student privacy, deletion, and sharing”; supporting §4, §6 and §8. This is a technical assessment for operator review, not a completed statutory DPIA or certification. Controller/processor roles, jurisdiction, purposes, lawful basis and institutional arrangements must be confirmed for the deployed service.

## Data flows

```mermaid
flowchart TD
  L["Learner browser"] -->|"Account and saved work"| A["Application Worker"]
  L -->|"Code and stdin for this run"| R["Isolated browser runner"]
  A -->|"Accounts, progress and grants"| D["D1"]
  A -->|"Explicitly saved files"| S["Private R2 bucket"]
  A -->|"Optional sign-in / OTP"| P["Google / SMS provider"]
```

The runner executes on the learner's device. Its separate origin supplies verified static assets and creates disposable execution workers; app cookies, user records and bindings never enter the bridge. Pressing Run is distinct from submitting practice or saving a file, which transmit code to the application. Ordinary infrastructure requests may still be visible to the hosting provider.

## Processing inventory

| Flow | Data and purpose | Main controls and limits |
|---|---|---|
| Account/session | Username, chosen profile fields, password digest, opaque session digest | No email required; reserved `.invalid` placeholder for unlinked accounts. Primary authorization, host-only HttpOnly cookie, credential CAS, expiry and revocation. Display name, username and optional school can appear on learning/leaderboard surfaces: they are not private fields. |
| Google OAuth | Verified provider subject, email, name and optional picture | Optional; PKCE/state/nonce validation; explicit linking. Matching email never silently takes over a password account. Google remains a separate processor/service whose terms and configured consent screen require operator review. |
| SMS | Phone number and short-lived OTP message to configured gateway | Optional; HTTPS, bounded timeout, no redirects, no OTP/body logging, distributed budgets. Provider identity, region, retention and agreement must be recorded because this repository supplies no universal gateway. |
| Learning | Lesson state, notes, practice source/output, server-scored answer selections, achievements | Bounded submissions; immutable issued assessment revision and idempotent finalization. Browser execution results are self-reported practice. Per-user summaries are derived data and cascade on erasure. |
| Storage/sharing | Explicit file bytes, metadata, owner and named recipient grants | Private bucket; authorization before conditional/range reads; immutable object keys; reviewed format allowlist, quarantine, version CAS, durable metering and cleanup. A recipient can keep an independently downloaded copy. |
| Certificate lookup | Random verification ID, recorded recipient name, course, issue time, validity | Public minimal fields; no grades, email or account ID. Account erasure removes the issuance. Explain the public name disclosure before using the certificate. |
| Feedback | Free-text message, optional screenshot, optional account association, minimized diagnostic fields | Thirty-day expiry, input/image bounds and metadata removal. Warning to avoid sensitive information. Linked feedback is erased; removing only the identifier would not make free text safe to retain. |
| Operations | Safe event types, request UUIDs, timings, fixed-cardinality metrics; provider-level request metadata | Log allowlists exclude learner code, tokens, bodies and arbitrary stacks. Native provider invocation logs require separate redaction/access/retention review; code-only allowlists do not govern every provider field. |
| Recovery and support | Restricted backups, deletion journal, optional WhatsApp/email support | Separate policies and access controls. Verify contact ownership and restrict identity evidence. Recovery is never allowed to re-expose erased records or revive exposed credentials. |

## Risks and mitigations

| Risk | Mitigation implemented | Residual risk / acceptance evidence |
|---|---|---|
| Assessment answers or saved source disclosed to another learner | Ownership checks, issued-question snapshots, response minimization, private/no-store account/file responses | Review actual production headers and all school sharing use cases. Certificates intentionally publish the recipient name. |
| Learner code escapes into authenticated context | Independent runner origin, sandbox, disposable worker, no app capabilities, exact-message validation and watchdog | Browser implementation bugs and device memory limits remain possible; maintain pinned assets and test supported browsers. |
| Feedback contains a person's face, address, password or health details | User warning, strict bounds, image metadata stripping, retention and linked erasure | Content itself can identify people; redacted metadata is not content anonymization. Limit support access and remove unsolicited sensitive content promptly. |
| Account deletion leaves R2 content or cached identifiers | Atomic loss of access, durable object outbox, per-user summary cascades, live eligibility checks for caches | Object failures require operational completion. Provider backups and independently downloaded copies need separate handling. |
| Abuse identifiers treated as anonymous | HMAC, short expiry and limited use; restricted operational records | Hashes/object keys can remain linkable. Do not reuse them for user profiling or public analytics. |
| Database recovery resurrects erased data | Restricted recovery resources and mandatory deletion replay before traffic | Requires an operator-owned deletion journal, drills and finite backup expiry. Source code alone cannot prove it occurred. |
| Minor/student data collected without appropriate authority | Clear supported-use policy and explicit limitation of current consent workflow | No age verification, guardian workflow or school contract is implemented. Stop an unsupported deployment pending review; a terms paragraph is not verified consent. |
| Institutional administrator assumed to own every learner file | File access requires an explicit grant; report metadata does not unlock content | A school must agree access/retention roles rather than expecting unrestricted account inspection. |

## Institutional acceptance worksheet

Before onboarding a school, complete and approve the following in its contract/deployment record:

1. Institution, responsible operator, intended learner ages, country/region and accountable privacy contact.
2. Whether the operator acts as controller, processor or both for each purpose; signed processing terms and approved subprocessors.
3. Legal basis and any needed guardian authorization, required notices, age/consent evidence and an actual workflow. Do not collect dates of birth merely to make a checkbox appear compliant.
4. Data residency, transfer assessment, support access, native logging and exact backup retention.
5. Account provisioning, course-end deletion, retrieval/access requests, school withdrawal and handling of downloaded shared files.
6. Incident contacts, contractual notification rules, retention exceptions and the measured deletion/restore drill.
7. Whether visible profiles, optional school names, leaderboards, feedback screenshots and public certificates are appropriate for that population.

## Sources and review status

The distinction between de-identification and anonymization follows the [ICO guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-sharing/anonymisation/introduction-to-anonymisation/). The supported-use restriction does not replace child privacy obligations described by the [FTC COPPA Rule](https://www.ftc.gov/legal-library/browse/rules/childrens-online-privacy-protection-rule-coppa). School consent, where available, has conditions rather than a blanket exemption; see [FTC edtech guidance](https://www.ftc.gov/business-guidance/blog/2020/04/coppa-guidance-ed-tech-companies-schools-during-coronavirus).

Engineering controls are covered by [DATA_RETENTION.md](DATA_RETENTION.md), [IMPLEMENTATION_PRIVACY.md](IMPLEMENTATION_PRIVACY.md), [IMPLEMENTATION_RUNNER.md](IMPLEMENTATION_RUNNER.md) and the test evidence for this release. Operator legal review, signed processor terms, provider-retention screenshots and institutional approval are not supplied by this source package.
