# Security API and action contracts, v1.9

The complete endpoint/export catalog and OpenAPI usage are in [API_REFERENCE.md](API_REFERENCE.md). These contracts describe the implementation in this release. They do not imply that provider credentials, hosted resources or deployment settings have been verified. Complete rollout requirements are in [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).

Server Actions use Next.js transport and are not stable, manually constructed REST URLs. Deploy their callers and server implementation together; learners with an old browser tab should refresh after this release. Identity comes from the HttpOnly session. A submitted user or resource ID is a lookup target, never proof of authorization. Each mutation also validates its domain inputs and permissions.

Action results differ by module: learning actions generally return `{ ok, data?, message? }`, notifications return `{ ok, error? }`, and feedback returns `{ ok: true }` or `{ ok: false, error }`. Callers must inspect the result before displaying success. Redirects and unexpected failures retain Next.js framework behavior. If a request fails after a mutation may have committed, inspect the latest state before retrying unless the operation below explicitly supports a safe retry.

## Authentication and recovery actions

The actions are defined in `src/app/actions/auth.ts`; OAuth routes are under `src/app/api/auth/google/`.

| Action or route | Input and authorization | Contract |
| --- | --- | --- |
| `signIn`, `signUp` | Bounded identity/password form fields; distributed IP and account budgets run before password hashing. | Existing passwords remain valid for sign-in and gradual hash upgrades. New passwords must be 8–64 characters and satisfy the shared category rules. Credential compare-and-set checks reject a stale login or hash upgrade after a concurrent reset. Only a digest of the new session bearer is stored in D1. |
| `changePassword`, profile and recovery-channel actions | Current account session, validated fields and fresh authentication where required by the action. | Password and recovery-channel changes invalidate competing recovery artifacts. Password changes revoke existing sessions. The server determines the affected account from the session. |
| `startRecovery`, `sendRecoveryPhoneCode`, `confirmRecovery` | Bounded username/code/password fields; IP, account and SMS budgets. | Recovery discovery returns a typed method-selection result; it does not send an SMS. A sent code has expiry and at most five atomic wrong attempts. A valid code authorizes the password update that consumes the proof and revokes competing sessions/proofs. Reuse fails. |
| `confirmSecurityRecovery`, `requestAdminRecoveryHelp`, `confirmAdminRecovery` | Validated question answers or a browser-bound administrator recovery grant. | Recovery commits recheck the expected proof and lock/expiry state. An administrator grant cannot be copied to a different browser or consumed twice. Discovery of available methods is rate limited; it is not a promise that account existence is indistinguishable. |
| `startPhoneVerification`, `confirmPhoneVerification`, `removeMyPhone` | Current session and validated phone/code fields. | OTPs are stored as HMAC digests. Verification and channel changes invalidate competing recovery proofs. A failed older SMS send cannot erase a newer code. |
| `deleteAccount` | Current learner session, authentication within 15 minutes and exact `confirmation=DELETE`; credentials budget. | Same-statement bearer/expiry/active/nonadmin guard; cascades account data and identifying feedback, queues R2 deletion before metadata loss, clears cookie after commit and redirects. No client user ID accepted. |
| `signOut`, `signOutAllDevices` | Current session. | Ordinary sign-out revokes the current browser session. The separate all-device action revokes all sessions for the account. |
| `GET /api/auth/google` and callback | OAuth state, PKCE, nonce and token claims; strict internal return path. Explicit linking also requires the current authenticated account. | Identity resolves by provider subject. A matching email never silently links Google to an existing password account. Callback and return origins must match the configured flow. |

The SMS gateway receives an HTTPS `POST` with `Authorization: Bearer <SMS_API_KEY>` and JSON `{ "to": "<recipient>", "body": "<message>" }`. The request has a ten-second timeout and refuses redirects; non-2xx responses are delivery failures. `SMS_GATEWAY_URL` and `SMS_API_KEY` are the preferred settings. `SMS_API_URL` and `SMS_API_TOKEN` remain accepted migration aliases. No console OTP fallback exists. An HTTP loopback gateway is permitted only by the explicit local test configuration, outside workerd.

## Assessments, practice and certificates

`beginQuiz` and the authoritative `submitQuiz` action are in `src/actions/quiz-submit.ts`. The compatibility `submitQuiz` export in `src/app/actions/learn.ts` delegates to that implementation and rejects the old client-score payload.

| Action | Input | Validation and result |
| --- | --- | --- |
| `beginQuiz(scope, targetId)` | Signed-in learner; scope is `lesson`, `module` or `final`; the target is a canonical lesson/module ID, or `all` for the final exam. | Returns an issued assessment with `{ attemptId, expiresAt, questions }`. Questions omit answer keys and explanations. Ownership, ordered question IDs and the immutable curriculum revision are stored on the server. Attempts expire after one hour; issuance is bounded. |
| `submitQuiz(input)` | `{ attemptId, selections: [{ questionId, ... }] }`. Single choice and true-false send `chosenOptionId`, the issued question ID plus its zero-based option index from `optionId(questionId, index)`, such as `question-id:0`. Multi-select sends `chosenOptionIds`, fill-blank `text`, order-lines `order` (shown line ids) and match-output `pairs` (`{snippetId, outputId}`). The server reads only the field its own question kind needs. | Strict schema rejects client scores, unknown fields, duplicate/unknown questions and invalid options (a malformed answer rejects the whole submission). Missing answers count as wrong. The server computes score and elapsed seconds. One atomic finalization creates one verified result; a valid retry returns that stored result. Successful `data` contains `{ attemptId, score, total, seconds, xpEarned, answers, questions }`, including finalized explanations. `xpEarned` is a nonnegative integer receipt or `null` for historical unrecorded awards. |
| `submitExercise(input)` | `{ lessonId, code, reportedOutput?, hintsUsed? }`; current learner and a canonical lesson exercise or practice-lab ID. | Code is limited to 20,000 characters; reported output is limited to 20,000; hints are 0–10. The server compares submitted output with canonical expected output where available, but the output remains untrusted. This saves self-reported practice and returns `xpAwarded: 0`. Client `passed` and `solutionViewed` fields are rejected. |
| `submitReview(input)` | `{ id, questionId, chosenOptionId, revision, curriculumRevision }` from the current review card. | The server checks ownership, stable question identity, current curriculum revision and due time, then compares the selected option with the answer key. A conditional revision update permits one schedule advance. Success returns `{ correct, answer, explain }` in `data`; stale or replayed revisions fail. |
| `touchLesson`, `updateNote`, `toggleSaved`, `updateDailyGoal` | Current learner, canonical content IDs and bounded values. | Lesson completion is monotonic for ordinary view events. Notes are capped at 8,000 characters; bookmarks use supported content kinds; daily goals are integers from 1 to 10. Learning writes share distributed budgets. |

From this release, `xpEarned` records the XP added at that attempt's commit, not its theoretical score value or the learner's current total. Under the first-completed-attempt policy it is `max(2*score - 2*(total - score), 0)`, plus 10 when the attempt is perfect, and it is awarded only when no verified attempt exists yet for the learner/scope/target. The receipt is calculated in the same INSERT as the verified result before the migration 0024 trigger adds it to the authoritative XP total. Concurrent attempts cannot each claim the first-attempt award; retrying returns the original receipt, and every later attempt earns zero. Migration 0024 (with 0017) is required before the new reader/writer. Historical receipts stay `null`; clients must not convert that to zero or invent a retroactive award. Guest practice earns zero saved XP.

The certificate page issues or reuses one record for an eligible signed-in learner. Eligibility requires all required lesson completions and a verified final assessment score of at least 80%. The record captures the recipient name at issuance, uses a random UUID and stores a hash of canonical fields. Historical client-scored results cannot qualify. This is an unproctored course-completion credential, not independent proof of programming mastery.

`GET /api/certificate/verify/[id]` is public and uses `Cache-Control: no-store`:

- A known, internally consistent issuance returns HTTP 200 with `{ valid, courseName, recipientName, issuedAt, revoked }`. `issuedAt` is a Unix timestamp in milliseconds. A revoked issuance returns `valid: false` and `revoked: true`.
- An invalid, unknown or inconsistent ID returns HTTP 404 with `{ valid: false }`.
- A verification service failure returns HTTP 503 with a generic `error`.

Verification never returns email, user ID, grades, submitted code or session information.

## Execution and practice-save lifecycle, v1.7.5

Local exercise grading releases Run/Stop controls before its separate `submitExercise` request finishes. The action contract remains `{ ok, data: ProgressSnapshot & { xpAwarded: 0 }, message? }` on success; authorization, input validation, rate limits and self-reported-practice status remain unchanged. Cancellation does not invoke the practice save. A save failure is reported separately and must not replace the completed local verdict. Repeated practice submissions are distinct bounded attempts, not an idempotent receipt; clients do not retry automatically or promise a durable background queue after the page closes.

`submitExercise` no longer invokes `revalidatePath`. Successful clients update their local progress and mark same-tab learning views dirty. A bounded per-route revision causes refresh only upon actual navigation or BFCache restoration; visiting one progress route cannot consume another route's pending update. A late save settling after navigation waits for another navigation instead of refreshing the newly active editor. This mechanism contains no learner identity or source, adds no polling, and does not provide cross-tab synchronization. Explicit lesson-completion controls retain their immediate server-rendered badge update.

Playground and shared code cards coalesce validated output for display, preserve the previous transcript during startup, flush before input/Stop and publish the complete final result. This changes presentation cadence, not the runner protocol, byte limits or timeouts. A prepared Run can display Running immediately; activity logging still waits for the real started message. Python assets are not fetched before an explicit Run, and each separate program still uses a fresh isolated interpreter.

## Files, sharing and Playground

| Surface | Authorization and input | Contract |
| --- | --- | --- |
| `POST /api/files/upload` | Current cookie session and exact configured app `Origin`; raw file body, explicit `Content-Length` and URL-encoded `X-File-Name`. | Authentication, file policy, size and atomic quota reservation precede body consumption. The route accepts 1 byte through 10 MiB, verifies the streamed length and supported content policy, and returns HTTP 201 with `{ ok: true, message }`. Validation/authentication/quota/type errors use 400, 401, 403, 409, 411, 413 or 415 with `{ ok: false, message }`. Do not send multipart data to this route. |
| `GET /api/files/[id]` | Current owner, exact current recipient or an administrator with an explicit admin share grant. | Authorization and quarantine checks run before R2 access, Range or conditional responses. Success is an attachment with `nosniff` and `private, no-store`. Supports a single byte range (206), matching ETag (304) and invalid-range response (416). Missing/unauthorized IDs return 404; no session returns 401; missing object content returns 410; storage failure returns 503. Admin role alone does not grant file contents. |
| `savePlaygroundFile(input)` | Current learner; `{ filename, code, fileId?, overwrite?, expectedVersion? }`. | New files need no version. An overwrite requires the owned file's current version, checked at admission and metadata commit. Success is `{ ok: true, fileId, version, filename, message }`. A duplicate name may return `duplicate`, `existingFileId`, `existingVersion` and a suggested name. Conflicts require reload or Save copy. |
| `loadPlaygroundFile(fileId)` | Current owner or authorized recipient of an available `.py` file. | Success returns `{ ok: true, fileId, version, filename, code, readOnly }`. A recipient receives `readOnly: true`; saving edits creates a copy and cannot overwrite the owner's original. Loading never executes source automatically. |
| File rename/share/revoke/delete actions | Current owner, valid resource/recipient and bounded metadata. | Grants apply only to the named recipient or admin share. Deletion removes access and durably queues the object; consumed operation counters are not refunded. |
| `reportFile(fileId, reason)` | Current owner or recipient; reason is 10–500 characters. | Reports are deduplicated per file/reporter. Reporting does not grant the reviewer private-content access. |
| `setFileQuarantine(fileId, quarantined)` | Fresh administrator authorization and a file with a report. | Updates quarantine state and file version and resolves reports. Quarantine blocks delivery/sharing. Administrators review report metadata; content access still requires its own grant. |

Storage accepts all 56 extensions listed in `ALLOWED_EXTENSIONS`, including binary documents, macro documents, images, web files and archives, per the operator's policy update. Both upload entry points preserve bytes and enforce the declared length. Recognizable executable prefixes remain rejected; prefix checks are not malware scanning. Existing quarantine flags are preserved. See [IMPLEMENTATION_STORAGE.md](IMPLEMENTATION_STORAGE.md) for quota units, the legacy billing baseline and the compatibility upload Server Action.

Playground save/autosave returns committed file identity/version for the editor to display. It does not revalidate the active page; Drive reads fresh authorized owner data on navigation or when the file picker opens. Run accounting likewise avoids route revalidation. These rendering decisions do not relax authentication, quotas, overwrite versions or the once-per-started-run activity contract.

The editor serializes saves with one coalesced successor, reads current draft/version at dispatch, and invalidates old document responses after a switch. This does not cancel a storage write already committed. A successful save marks same-tab Drive data dirty; any needed router refresh occurs only while `/files` is active, including cached back/forward restoration. The Playground is not refreshed, and cross-tab invalidation is not promised.

## Feedback and notifications

| Action | Authorization and input | Contract |
| --- | --- | --- |
| `submitFeedback(message, screenshot?, clientMeta?)` | Optional current user; distributed IP/account limits and a durable global daily budget. | Message is 1–2,000 characters. An optional JPEG data URL is capped at 384 KiB decoded and 1,600 × 1,600 pixels; server processing strips metadata. Only redacted route and basic device/browser details are stored. Returns `{ ok: true }` or `{ ok: false, error }`. The caller preserves its draft on failure. |
| `removeFeedback`, feedback reply actions | Administrator authorization; valid IDs and bounded reply fields. | Feedback removal is explicit. Replies are targeted notifications and do not expose the original diagnostic payload. Feedback is scheduled for deletion after 30 days; deleting an account erases its linked feedback. |
| `markNotificationReadAction`, `clearNotificationAction` | Current user and a visible positive notification ID. | Database predicates enforce visibility; repeated acknowledgements are idempotent. The client commits its display state only after `{ ok: true }` and announces failures. |
| `markAllNotificationsReadAction`, `clearAllNotificationsAction` | Current user. | Applies to that user's visible notifications. Total unread count is independent of the returned feed page. |
| Administrator notification actions | Fresh administrator authorization; bounded title/message/recipient/type/link. | Links must be safe internal paths or HTTPS URLs without embedded credentials. Returns `{ ok, error? }`. |
| `getLatestNotificationsAction()` | Current user, or an empty feed for a signed-out visitor. | Returns `{ notifications, unreadCount }`. A database refresh failure throws a generic error; clients retain the previous feed rather than displaying a false empty result. |

## Operational endpoints

All operational responses use `Cache-Control: no-store`.

| Endpoint | Authentication and input | Response and limits |
| --- | --- | --- |
| `GET /api/health` | Public. | HTTP 200 `{ status: "ok" }`. This is liveness only: it does not read D1, probe R2 or write a heartbeat. |
| `GET /api/health?ready=1` | `Authorization: Bearer <HEALTH_CHECK_TOKEN>`. | Checks required secret lengths, configured password policy, expected database schema, R2 binding availability and operational aggregates. Returns `{ status: "ok", ready: true, checks, metrics, storage, cleanup }`, or 401 `{ status: "error" }`, or 503 `{ status: "error" }` / `{ status: "degraded", ready: false, checks, metrics, storage, cleanup }`. Any sampled dead letter, oldest overdue cleanup beyond 24 hours or retained storage at least 9,310,000,000 bytes degrades readiness. It does not prove actual R2 object access, SMS/OAuth delivery or load capacity. Cleanup aggregates cover at most 1,000 pending rows; a count of 1,000 means at least that many. |
| `POST /api/internal/maintenance` | Independent `Authorization: Bearer <CRON_SECRET>`. | Runs retryable object cleanup, feedback/metric/rate-limit retention, abandoned assessment pruning and expired-session cleanup. Hourly success returns `{ storage, feedback, rateLimits, sessions, metrics, abandonedAssessments, leaderboard, daily, catchUp, summaryLeases }`. Header `x-maintenance-schedule: daily` runs yesterday-UTC aggregation only and returns `{ daily }`; invalid authorization returns 401; job failure returns 503. A successful HTTP response can include failed individual deletions in `storage.failed`, so inspect the job results. |
| `POST /api/telemetry` | Exact app `Origin`; JSON; anonymous IP/global limits. | Body is at most 1 KiB and must contain only `{ event, release, digest? }`. Events are `client_runtime`, `client_rejection`, `error_boundary` or `runner_initialization`; release/digest formats are validated. Returns 204 on success, 400 for invalid input/ingestion failure, 403 for origin rejection, 408 for body timeout, 413 for size/body rejection, 415 for content type or 429 for rate limiting. No error text, stack, URL, source code, stdin or account fields are accepted. |

Readiness, maintenance and telemetry are not public administrative APIs. Client error reports are untrusted diagnostic signals and must never authorize a mutation or destructive automation. See [OBSERVABILITY_RUNBOOK.md](OBSERVABILITY_RUNBOOK.md) for monitoring, retention and alert setup.

## Isolated runner protocol

`/python-runner.html` is served by the separate runner Worker, not the authenticated app. Only configured exact parent origins may initialize its bridge. The app and iframe check source window, origin, protocol, random run ID and correlation token; the token is not an account credential.

The shared request/response types and byte limits are defined in `runner/src/protocol.ts`. Code and follow-up practice assertions are each capped at 64 KiB UTF-8; accumulated stdin/answers are capped at 16 KiB; runtime output uses a bounded capture budget. A fresh module worker serves each run. External watchdogs enforce the configured execution deadline, and Stop/reset disposes the realm. No application user data, cookies, session tokens or bindings are passed to it. Browser memory and suspended-tab timer limits remain documented platform constraints in [IMPLEMENTATION_RUNNER.md](IMPLEMENTATION_RUNNER.md).

No R2 or provider operation participates in an interactive SQL transaction. Durable predicates, reservations and outboxes provide the stated retry behavior; repeating an external SMS send is not inherently free or idempotent. Account deletion revokes access before asynchronous physical object cleanup, which must remain monitored until complete.

## P2 public metadata and correlation

`GET /api/curriculum/latest` returns the current `{version,url}` with a 60-second public lifetime. `GET /api/curriculum/{version}` returns only module/lesson metadata, with a SHA-256-addressed version, one-year immutable policy and quoted ETag. Neither returns answers, questions, exercise solutions, account data, cookies, request IDs or D1 bookmarks. Query parameters are rejected. Malformed version 400; unknown/stale version 404; unavailable 503. Errors are private,no-store,max-age0. Exact `If-None-Match` returns 304. Only the current shipped version is served; callers discover latest after a 404.

Other wrapped API routes receive a server-generated `X-Request-ID` and, when applicable on success, an opaque `X-D1-Bookmark`. A bounded printable `x-d1-bookmark` request hint guides the request-scoped database session, never authorization. Protected data, files and nonces remain private/no-store; post-write and security reads retain primary consistency.

The shared Server Action parser ceiling is1MiB including protocol overhead. The raw streaming upload endpoint handles accepted files up to 10 MiB. Do not send multipart uploads or large Playground payloads expecting the file allowance to override the framework parser.

Hourly `catchUp` is `{days:[{day,status,rows}],remaining,overLimit}`. It processes at most two missing/stale closed UTC dates from the previous 31 days after current-day aggregation. Remaining dates continue on later hourly runs; an over-limit job returns 503 rather than accepting a truncated aggregate.
