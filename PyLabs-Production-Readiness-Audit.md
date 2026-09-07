# PyLabs / PyQuest — Production-readiness audit

**Decision: NO-GO for expansion to 10,000+ concurrent learners. Provisional readiness score: 42/100.**

Audit date: **7 September 2026 (UTC)**. Scope: the supplied `d1-r2.zip`, evaluated against all 11 requested areas. The application has a workable Workers/D1/R2 foundation, but the supplied code does not establish trustworthy assessment results, enforce storage budgets reliably, isolate learner code from the signed-in application, or demonstrate operational capacity at the requested scale.

This is an audit, not a remediation release. No application source was changed and no production endpoints, deployments, secrets, or databases were modified. Recommendations and code examples below are proposed changes, not tested patches.

## Evidence and limitations

- Source references such as `src/lib/password.ts:7` refer to the files and original line numbers in the uploaded ZIP. They identify evidence independently of older documentation claims.
- Archive SHA-256: `487e4d2b81c2dd928a9b172fc259929e63099b430af1013560cf71bad15314fc`.
- **Confirmed** means directly observed in source or reproduced in an isolated local experiment. **Conditional** means impact requires a stated configuration or attacker capability. **Unverified** means the archive cannot establish the production state.
- No access was available to the deployed Worker version, Cloudflare account settings, WAF rules, billing plan, dashboards, CI branch protection, production telemetry, or representative load-test results. A missing repository configuration does not prove the corresponding dashboard setting is disabled.
- The archive contains populated `ADMIN_PASSWORD` and `GOOGLE_CLIENT_SECRET` entries, stored user data, and raw session records. Values are deliberately excluded from this report. Read-only aggregate inspection found **79 users and 163 sessions** in `pyquest.db`; all 163 session expiry timestamps remain in the future through 7 September 2026 UTC. Their validity against production is **unverified**. The import tooling intentionally excludes sessions, so archived sessions are not proof that production imported them.
- Current platform assumptions were checked against primary Cloudflare, OpenNext, Next.js, Pyodide, and OWASP sources. The numeric references in the supplied brief were not accompanied by a bibliography; this report supplies independently verified source links.

**Priority definitions:** P0 = contain immediately, before broader exposure; P1 = required before the 10,000-concurrent launch; P2 = complete in the 30-day hardening period. Risk labels describe consequences, while priorities describe sequencing. A low-probability conditional finding can still require immediate containment.

| Audit area | Risk | Leading issue | Priority |
|---|---|---|---|
| 1. Edge architecture | High | Buffered uploads and silent fallback when bindings cannot resolve | P1 |
| 2. Database | High | Concurrent state changes are not consistently atomic; global history scans | P1 |
| 3. R2 and files | High | Quota bypasses, concurrent overshoot, and orphaned objects | P0/P1 |
| 4. Authentication | High; Critical if exposed admin credentials/session enable production administrative access | Sensitive archive, weak password work factor, missing abuse controls | P0 |
| 5. Headers and validation | High | Missing app-level CSP/framing policy and incomplete action validation | P1 |
| 6. Python execution | High | Learner Python runs in the application window without enforceable termination | P0/P1 |
| 7. Performance and scale | High | No demonstrated capacity; single-primary aggregation bottlenecks | P1 |
| 8. Observability | High | No reproducible alerting/tracing setup or operational evidence | P1 |
| 9. Delivery and recovery | High | Missing packaged CI/staging; import incompatibility and incomplete recovery drills | P1 |
| 10. Edtech integrity | High | Client-controlled grades/XP, non-verifiable certificates, privacy discrepancies | P0/P1 |
| 11. Maintainability | Medium | Useful documentation, but verification claims and delivered contents disagree | P2; release gates P1 |

## 1. Edge architecture and Worker runtime

**Current state.** The deployment file is `wrangler.jsonc`, not `wrangler.toml`. Its compatibility date is `2026-09-02`, only **five days old**, and `nodejs_compat` is enabled (`wrangler.jsonc:3–8`). `ASSETS`, `DB`, and `BUCKET` are configured (`20–36`). This satisfies the requested 90-day date check. `global_fetch_strictly_public` is also enabled; it is not a substitute for application authorization.

The adapter uses `defineCloudflareConfig({})` (`open-next.config.ts:14`). The D1 driver is native, and the local `better-sqlite3` driver is imported through an opaque, deferred import (`src/db/client.ts:60–72,98–109`). No boot-time schema DDL was found. OpenNext expects the Next.js Node runtime with Workers-supported Node APIs; a blanket ban on all Node APIs or conversion to Next's Edge runtime would be incorrect. [OpenNext runtime guidance](https://opennext.js.org/cloudflare).

| Check | Observation and implication |
|---|---|
| Binding types | No generated Worker environment declaration or `wrangler types` script is supplied. D1 uses an `env` assertion (`client.ts:65`); R2 uses a handwritten subset (`storage.ts:187–207`). Misspelled or missing bindings can escape type checking. |
| Download memory | `readObject()` returns R2's body stream directly (`storage.ts:278–284`), and the file route returns that stream (`api/files/[id]/route.ts:45–68`). This is already streaming; adding a `TransformStream` solely to satisfy a checklist would add no benefit. |
| Upload memory | `uploadFile` converts the complete file to an ArrayBuffer/Uint8Array before `putObject`; Server Actions accept bodies up to 12 MB (`actions/files.ts`, `next.config.ts:8–12`). The 10 MiB application file cap bounds one file, not concurrent isolate memory or parser copies. |
| Module state | `cachedD1` caches a database handle (`client.ts:51–69`), not a user. `currentUser` uses React request/render memoization (`session.ts:46–51`). Leaderboard caches and the release-notification Set are isolate-local, so they cannot coordinate all Workers. No direct cross-user session leak through a global variable was established. |
| Promise handling | Typed promise rules exist (`eslint.config.mjs:33–45`); important data mutations are awaited. However, `checksVoidReturn:false` weakens callback checks. Catch-all suppression in storage and navigation hides failures. No durable cleanup queue or `waitUntil` workflow was found. |
| Missing bindings | Both resolvers catch all context errors and treat them as absent bindings (`client.ts:60–72`, `storage.ts:200–207`). In a Worker, that can lead to an invalid native-driver import or non-durable filesystem fallback instead of a clear service failure. |
| Build proof | The Worker output is absent. The source-level isolation pattern is good, but successful current bundling/startup has not been reproduced. |

**Risk: High.** The architecture is plausible; failover behavior and concurrent upload memory are the principal runtime risks.

**Recommendations, in order:**

1. **P1:** Require an explicit deployment mode. In Cloudflare mode, fail closed with a structured configuration error if `DB` or `BUCKET` is missing. Preserve the Node fallback only for explicitly selected local development/test mode. Do not use `NODE_ENV` alone: local `next start` also runs in production mode.
2. **P1:** Generate environment types with `pnpm exec wrangler types --env-interface CloudflareEnv`; include the output in TypeScript and check regeneration in CI. Keep driver-specific session handling in `src/db/client.ts`. [Cloudflare TypeScript guidance](https://developers.cloudflare.com/workers/languages/typescript/).
3. **P1:** Move uploads to an authenticated streaming route or a tightly scoped upload flow with enforced size limits, quota reservation, and post-upload verification. Authenticate and reserve capacity before consuming the body; use backpressure and abort handling. Test overlapping maximum-size uploads in `workerd`.
4. **P1:** Keep mandatory writes awaited. Put durable retries into a queue/outbox; `waitUntil()` can extend background work but is not a durable job system. Record sanitized errors instead of silently treating every failure as success.
5. **P2:** Retain the current compatibility date until the next tested update. Establish a monthly upgrade rehearsal, rather than changing runtime behavior during an incident.

## 2. Database layer: D1 and Drizzle

**Current state.** Seven ordered SQL migrations own schema creation. D1 uses the binding directly; no application D1 REST adapter was found. Drizzle and the raw SQL helper bind parameters (`src/db/client.ts:237–275`). Foreign keys are enabled in local SQLite, and D1 multi-statement work uses `batch()` (`client.ts:132–143,207–231`). The retired heartbeat route and table are absent from runtime code; migration `0003_drop_online_heartbeats.sql` removes the table.

All seven migrations applied to a fresh synthetic SQLite database, with integrity check `ok` and no foreign-key violations. This validates SQLite schema consistency, not hosted D1 parity or a production upgrade from existing data.

| Finding | Evidence | Consequence |
|---|---|---|
| Activity timestamp unit mismatch | `session.ts:63–65` compares seconds against timestamps created with `Date.now()` in `queries.ts:82,152–171` | Normal millisecond `lastSeenAt` values never satisfy the five-minute cutoff. Activity/admin metrics become stale. This is a correctness bug, not a working write-throttle implementation. |
| Read/modify/write races | `markLessonViewed`, `queries.ts:739–782`; security recovery counter `426–454` | A stale lesson view can undo another request's completion. Parallel recovery failures can overwrite each other's increments. Both patterns reproduced with synthetic interleavings. |
| Local transaction isolation mismatch | `client.ts:220–231` awaits statements between manual BEGIN/COMMIT on one shared connection | Overlapping local calls can produce nested-transaction errors; unrelated same-connection work can be committed/rolled back together. D1 batch behavior does not reproduce this local interleaving. |
| Global ranking work | `queries.ts:1014–1125`; dashboard `page.tsx:53–55` | Aggregates scan learner/history tables and ranking caches exist only per isolate. `rankForUser` searches only the first 1,000 rows: learners below that range get no rank even when ranked. |
| Pagination after aggregation | `queries.ts:1303–1326` | Admin pagination limits returned users, but large history aggregations still run before the limit. |
| Scan-heavy quota/session paths | Storage aggregates `queries.ts:2214–2239`; session pruning on login `session.ts:94–97` | Synthetic query plans show scans for global monthly file counts and expired-session cleanup. A small response does not imply few D1 rows read. |
| Import SQL incompatibility | `script/import-sqlite.ts:120,144` emits BEGIN TRANSACTION and COMMIT | The generated file conflicts with D1 import instructions. Cloudflare explicitly requires these wrappers to be removed. [D1 import requirements](https://developers.cloudflare.com/d1/best-practices/import-export-data/). |
| Unique-index upgrade precondition | `migrations/0007_notifications_version_index.sql:5–7` | Fresh application succeeds, but an existing database with duplicate non-null notification versions can reject the unique index. Check and resolve duplicates before applying; do not rewrite an already-applied migration. |

The synthetic performance fixture used 2,000 users, 40,000 exercise attempts, 40,000 quiz attempts, and 10,000 activity records. `EXPLAIN QUERY PLAN` confirmed history/table scans. These are workload-shape findings; local SQLite timing is not evidence of hosted D1 latency.

**Risk: High.** The missing heartbeats and parameterized SQL are real strengths, but races, history growth, and migration recovery need correction before scaling.

**Recommendations, in order:**

1. **P1:** Fix the time unit and make the throttle a conditional write so concurrent navigation cannot all update the row. For example, inside the portable query layer:

   ```sql
   UPDATE users
   SET last_seen_at = ?
   WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?);
   -- Parameters: nowMs, userId, nowMs - 300_000
   ```

   Preserve the precheck to avoid sending unnecessary UPDATEs. Add a concurrent test and budget the resulting writes; fixing the bug restores genuine activity writes.
2. **P1:** Replace state-dependent read/modify/write sequences with conditional SQL/UPSERTs and affected-row checks. Keep lesson completion monotonic for ordinary view events, with an explicit separate reset operation. Use atomic increments and expiry/consumption predicates for recovery.
3. **P1:** Serialize all access to the shared local connection for the full asynchronous transaction, or execute the local transaction synchronously; test the same domain invariants against D1 batches. Serializing only `runAtomic` callers still lets unrelated queries enter another caller's transaction.
4. **P1:** Maintain incremental per-user learning totals and query a bounded leaderboard summary. Implement true rank lookup across all eligible learners. Choose cache freshness deliberately and coordinate invalidation; avoid whole-history aggregation on a cold dashboard request.
5. **P1:** Add indexes after checking actual query plans: session expiry, activity `(user_id, kind)`, and recent attempts `(user_id, created_at)`. Notification recipient/time indexes already exist in migration 0004. Replace file-row quota scans with an accounting ledger rather than just indexing the flawed proxy. Account for index write costs.
6. **P1:** Rehearse forward migrations, duplicate-version cleanup, imports, and restoration on a separate D1. Remove transaction wrappers from D1-targeted exports. Preserve consistent SQLite snapshots, including WAL considerations.
7. **P2:** Introduce D1 Sessions/read replication through the adapter for eligible reads. Keep authorization/revocation checks and post-write reads on an appropriate consistent path. Enabling replicas alone has no effect without the Sessions API. [D1 read replication](https://developers.cloudflare.com/d1/best-practices/read-replication/).

## 3. R2 object storage, uploads, and sharing

**Current state.** Native R2 `put/get/head/delete` methods are used (`src/lib/storage.ts:235–309`); there is no application S3 SDK credential path. Object keys use `crypto.randomUUID()`. Filenames are sanitized and extension types are allowlisted (`storage.ts:153–168`). All file downloads specify attachment disposition and `nosniff`, including HTML/SVG (`api/files/[id]/route.ts:61–65`).

Downloads authenticate and check owner/explicit-recipient/admin-group grants before reading objects (`route.ts:26–43`). An administrator role alone does not grant arbitrary downloads. Sequential file IDs do not defeat these checks. Signed URLs are optional; the authenticated proxy is a valid access-control design. Whether an R2 public endpoint has also been enabled outside this code is unverified.

**Confirmed quota problems:**

- Monthly bytes, Class A usage, and the hourly upload counter are derived from the current `files` rows (`queries.ts:2214–2239`). Deleting a file deletes the evidence of the upload operation.
- Playground overwrites perform fresh R2 PUTs but retain a single metadata row and original creation time (`actions/playground.ts`). The hourly uploader guard is not applied to this overwrite path.
- Usage checks and writes have no shared reservation. Two concurrent requests can both see enough room and exceed user/global caps.
- In isolated checks using the source queries, deleting 30 uploaded records reset the hourly/monthly operation proxies from 30 to zero. Thirty-one overwrites of a pre-month file left these proxies at zero. Two 6 MiB uploads, each checking an initial 94 MiB balance, both passed a 100 MiB limit and produced 106 MiB.

The accounting model also confuses uploaded bytes with retained storage. R2's standard free storage allowance is **10 GB-month**, not a monthly upload allowance; Class A includes PUTs, and GET/HEAD are Class B. Deletes are free. A 9.8 GiB binary constant is about 10.52 decimal GB, so unit choice also matters. Retaining uploads across months can exceed storage limits even when each month's new uploads stay under a cap. [R2 pricing and operation definitions](https://developers.cloudflare.com/r2/pricing/).

**Lifecycle and delivery gaps:**

- PUT success followed by metadata failure leaves an orphan. Two simultaneous overwrites can each replace the same old key; the losing new object becomes unreferenced.
- `deleteObject` catches every deletion error as if the object were already absent (`storage.ts:301–309`). Metadata can disappear while the object remains. No scheduled reconciliation/retry job was found.
- Downloads set `private, max-age=3600` (`route.ts:65`) while the global configuration sets `no-store`. If the route policy wins, a browser may reuse a previously authorized response without a fresh ACL check. Final deployed headers were not tested. This is a cache-policy conflict, not a demonstrated origin authorization bypass. A previously downloaded copy cannot be recalled in any case.
- Range and conditional requests are not implemented: `_request` is unused, R2 gets the whole object, and the declared ETag does not produce a 304 response.
- Validation checks extension and size, not file signatures or malware. Macro-enabled documents and archives are accepted. No server archive extraction was found, so there is no demonstrated server ZIP-bomb path; recipients remain exposed to malicious downloaded content.

**Risk: High.** The origin ACL and attachment design are sound; the budget protection and cleanup promises are not reliable.

**Recommendations, in order:**

1. **P0:** Until accounting is fixed, restrict upload/overwrite access or use the existing `STORAGE_PAUSED=true` gate with a tested configuration rollout. The code checks this flag for new writes; it is not a globally instant control-plane switch and cannot cancel work already in progress.
2. **P1:** Create durable usage accounting for retained bytes, pending reservations, and actual PUT operations. Include all save/overwrite/delete paths, retries, and administrative jobs. Never erase consumed operations on file deletion. Reserve atomically before storage work and reconcile failed/abandoned reservations.
3. **P1:** Version file metadata and use compare-and-swap on overwrites. Record orphan-cleanup work durably when uploads/metadata transitions fail. Retry deletion failures and reconcile R2 inventory with the database using bounded, idempotent jobs.
4. **P1:** Set `Cache-Control: private, no-store` directly on sensitive download responses and test logout/revocation in a browser. Preserve attachment disposition and per-request authorization.
5. **P1:** Apply consistent rate limits to Playground saves as well as the uploader. Bound metadata fields and validate supported signatures where meaningful; use quarantine/scanning if shared documents are offered to a broad student audience.
6. **P2:** Add authorized range/conditional responses if file sizes or user journeys justify them. Batch cleanup deletes for fewer calls/less latency; do not claim that batching deletes saves Class A charges.

## 4. Authentication and session security

**Current state.** Passwords use PBKDF2-SHA256 with random 16-byte salt and a 32-byte result, but the iteration count is **25,000** (`src/lib/password.ts:7–9,67–75`). This fails the requested minimum of 100,000. Legacy bcrypt verification is lazy and successful password login invokes upgrade logic. New session tokens use 32 random bytes (`session.ts:36–43`).

Cookies are `HttpOnly`, `Secure` in production, `SameSite=Lax`, path `/`, and expire after 30 days (`session.ts:94–105`). Lax is reasonable for a Google OAuth callback; Strict is not an automatic requirement for this flow. Sessions have an absolute server-side expiry, not a seven-day inactivity policy or refresh-token rotation. Opaque sessions do not require a separate refresh-token system.

| Finding | Evidence and scope | Risk |
|---|---|---|
| Credentials and sessions in release archive | Populated credential fields in the delivered environment file; raw session token persistence in `queries.ts:692–711`; 163 future-expiry archived sessions | Critical if exposed admin credentials/session enable production administrative access; High for other production credential/session exposure, depending on actual privilege and reuse |
| Weak password work factor/minimum | `password.ts:7`; six-character minimum at `scoring.ts:59–60` | High, particularly if password hashes are disclosed |
| Missing abuse controls | `actions/auth.ts` sign-in/sign-up/SMS-send flows have no application IP/account limiter; anonymous feedback is also writable (`actions/feedback.ts:87–144`) | High; credential guessing, SMS cost, database/write abuse |
| Recovery attempt races | `queries.ts:426–454`; OTP handlers compute a counter from a previously read record | Medium standalone; concurrent guesses undercount failures. Greater impact depends on feasible guessing/abuse or possession of a valid proof |
| Production SMS logging fallback | `sms.ts:16–20` logs phone and complete message when no gateway URL is configured | Medium; potentially High when production uses this fallback and an attacker can read logs containing a live recovery OTP |
| OAuth placeholder-email auto-linking | Real-domain synthetic email in `recovery.ts:81–84`; `upsertOauthUser` matches email and attaches provider in `queries.ts:1466–1507` | High conditional: someone controlling a Google-verified mailbox matching that placeholder can attach to the learner account |
| OAuth return-path redirect | Google start route's path test (`api/auth/google/route.ts:25–30`) accepts a slash followed by a backslash; callback `route.ts:105` resolves it externally | Medium; post-login open redirect, reproduced locally |
| Admin-policy drift | `currentUser` promotes matching email but does not demote an old admin (`session.ts:57–60`); admin role-change action can promote others | Medium; conflicts with the documented single-admin policy; no unauthenticated promotion found |

The OAuth path validates state using a short-lived cookie and obtains verified identity data from Google. It also uses PKCE, nonce, issuer/audience verification and rejects unverified email (`lib/google.ts:68–141`, callback `route.ts:63–70`). No missing-state CSRF vulnerability was established. A hosted-domain `hd` hint is not needed for a public learning platform; for an organization-only product, enforce the verified domain claim server-side. Do not treat a request hint as authorization.

The placeholder-email issue was reproduced by running the extracted OAuth upsert function with a synthetic mocked database. It does **not** show that an ordinary Gmail user can impersonate another learner; verified control of the matching address is a required precondition.

**Risk: High, potentially Critical if exposed administrator credentials or sessions enable production administrative access.** A valid OAuth client secret or ordinary learner session alone does not establish Critical impact. Production validity and privilege were not tested.

**Recommendations, in order:**

1. **P0:** Establish whether the packaged password, OAuth secret, hashes, and sessions are used in production. Rotate matching credentials and invalidate matching/all exposed session records; review access history. Remove secrets and runtime data from future release packages using an explicit source allowlist. Do not publish this ZIP as a clean source distribution.
2. **P0:** Add distributed account/IP throttles before password hashing and before SMS generation; include resend, registration, recovery discovery, anonymous feedback, and credential-setting actions. Use escalating delays and generic public responses, with atomic account counters. A per-isolate Map cannot enforce a global limit.
3. **P1:** Raise password strength and use a versioned work-factor upgrade. OWASP recommends 600,000 iterations for PBKDF2-HMAC-SHA256. Validate the intended factor on the **hosted Workers runtime** before rollout: Cloudflare's runtime has a documented history of a 100,000-iteration cap, and local Web Crypto success does not establish hosted support. If the required password policy cannot be supported safely, use an approved authentication service rather than silently weakening it. [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Cloudflare runtime issue](https://github.com/cloudflare/workerd/issues/1346).
4. **P1:** Store a hash of each high-entropy session token and keep the raw token only in the cookie. Migrate/revoke existing sessions deliberately. Add inactivity expiry, stricter admin session lifetime/step-up authentication, and explicit all-device revocation. Ordinary logout currently deletes only the current token (`session.ts:108–113`).
5. **P1:** Represent absent email as absent data or a reserved non-routable value; never auto-link OAuth to placeholder-email records. Require proof of existing-account ownership for linking and rely on provider subject IDs for subsequent sign-in.
6. **P1:** Make OTP consumption, credential change, and session revocation atomic where possible; reject concurrent/reused proofs. Make the console SMS transport explicitly development-only and fail closed in production without a configured provider.
7. **P1:** Reuse the existing safe return-path helper for OAuth, verify the resolved origin, and reject backslashes/control characters. Reconcile admin permissions against a documented policy and audit role changes.

8. **P1:** Invalidate outstanding recovery codes/grants when a password or recovery channel changes. `changePassword` and `finishPasswordReset` revoke sessions but leave other recovery artifacts; `removeMyPhone` deletes profile verification codes, not password-reset codes (`actions/auth.ts:233–236,349–355,618–650`). Someone already holding an unexpired proof can otherwise reset again after the owner changes credentials.

## 5. Security headers, CSP, CORS, and validation

**Current state.** The app config sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a Permissions Policy disabling camera, microphone, and geolocation (`next.config.ts:18–25`). It does not define CSP, HSTS, X-Frame-Options, or `frame-ancestors`. Cloudflare may add some headers independently; deployed responses were not inspected.

Wildcard CORS is scoped to public `/_next/static/*` resources (`next.config.ts:32–47`) so sandboxed embeds can load scripts and fonts. No credentialed wildcard API policy was found. Removing this static-asset policy would violate the documented embed requirement without improving authenticated API security.

Zod validates many authentication and learning inputs. It does not validate every action. Examples include `submitReview`, notes/bookmark actions (`actions/learn.ts:177–218`), notification IDs and unbounded form fields (`actions/notifications.ts:27–38,95–139`), and feedback metadata. TypeScript types disappear at runtime. Existing quiz Zod validation accepts client scores and unrestricted nonempty targets; this is also a domain-validation defect, not merely malformed JSON handling.

**Risk: High.** The most consequential gaps are the Python execution trust boundary and semantic validation; headers alone cannot repair them.

**Recommendations, in order:**

1. **P1:** Give the authenticated application a nonce-based CSP compatible with Next.js hydration, plus `object-src 'none'`, a restrictive `base-uri`, and an explicit framing policy. Test JSON-LD and required inline behavior rather than adding broad `unsafe-inline`/`unsafe-eval` to silence failures.
2. **P1:** Place Python execution on a dedicated origin and define a separate policy allowing the exact pinned runtime/package endpoints and `'wasm-unsafe-eval'` where supported/needed. Permit a worker source explicitly. Restrict network destinations; CORS does not prevent all outbound exfiltration requests.
3. **P1:** Decide which pages may be embedded. Use `frame-ancestors` to allow only intended parents, and deny framing of authenticated account/admin pages unless a defined product flow needs it. Do not apply a blanket DENY that breaks the existing public embed requirement.
4. **P1:** Configure and verify HSTS at the authoritative edge. Add `includeSubDomains`/preload only after confirming every affected hostname is HTTPS-ready and making the deliberate preload commitment.
5. **P1:** Validate unknown inputs at every exposed mutation boundary: bounded strings/arrays, valid enums, existing curriculum IDs, resource ownership, and coherent scores. Bound feedback metadata and screenshot decoding separately from the large global Server Action body allowance. Give anonymous feedback its own rate and storage budget.
6. **P2:** Add response-level tests for authenticated pages, error responses, file downloads, static chunks, and embedded execution. Audit actual production headers rather than relying on `next.config.ts` alone.

## 6. Pyodide WebAssembly and client-side execution

**Current state.** Pyodide is pinned to `https://cdn.jsdelivr.net/pyodide/v314.0.5/full/` (`src/lib/python.ts:10`), rather than `latest`. The interpreter is loaded on demand and reused within the browser tab. Learner Python is not executed by the application server.

The loader appends a script to the current document and invokes `window.loadPyodide` (`python.ts:56–94`). Execution uses synchronous `runPython` and full Python builtins (`285–305`). There is no dedicated execution Web Worker or application-internal sandbox iframe. The separate embedding test embeds the whole application; it does not establish a boundary between Python and the application inside that frame.

| Check | Finding |
|---|---|
| Origin isolation | A fresh Python variable dictionary does not isolate browser permissions. Pyodide exposes JavaScript through its `js` bridge; Python can access the DOM and browser APIs. [Pyodide JavaScript bridge](https://pyodide.org/en/stable/usage/quickstart.html). |
| Time limits | A real five-second cooperative `sys.settrace` guard checks every 400 trace events (`python.ts:289–305`). Learner code can disable it, and long native/WASM operations may not yield trace events. Follow-up grading runs after tracing is removed (`305–319`). |
| Memory/output | Output buffering has a 120×1024 string-unit cap (`235–253`), but this is not an interpreter memory limit. No hard termination/reset mechanism exists. A long operation blocks the application UI. |
| Output XSS | stdout/stderr are React text children (`components/code.tsx:326–333`, `playground-client.tsx:958–966`), not HTML sinks. Traceback cleanup is cosmetic. No output-based HTML injection was established in these paths. |
| Filesystem | No application `mountNativeFS` or File System Access integration was found. Pyodide's virtual filesystem is not unrestricted access to the learner's local disk. |
| Network | Browser fetch/HTTP access remains available subject to browser rules. CORS limits cross-origin response access; it is not a universal egress barrier. |
| Runtime reuse/input | Builtins/modules/files can persist between runs. Interactive input restarts the program with accumulated answers (`python.ts:164–202`), so earlier file/network side effects can repeat. This is same-tab correctness risk, not cross-user server state leakage. |

**Risk: High.** If a learner or administrator copies/imports attacker-provided code and presses Run, that code can act in the authenticated application's browser origin. HttpOnly prevents reading the session cookie directly; it does not prevent authenticated same-origin requests. No automatic cross-user execution or production account takeover was demonstrated.

**Recommendations, in order:**

1. **P0/P1:** Move the interpreter to a disposable **module-type Web Worker on a dedicated execution origin**, accessed through a small isolated iframe bridge. Pass only bounded code/stdin/results. Validate message source, exact origin, per-run ID, and schema. Do not pass account data or app tokens to the runner. A same-origin worker alone removes DOM access but still has authenticated same-origin network capability. [Pyodide module-worker guidance](https://pyodide.org/en/314.0.0/usage/webworker.html).
2. **P1:** Use an external watchdog to terminate and recreate the worker after a deadline, including learner callbacks invoked during checks. Provide Stop/reset behavior. Do not rely on same-thread timers, Python string filters, or an interrupt flag alone.
3. **P1:** Restrict runner egress and keep app APIs unavailable through cross-origin credentialed access. Use host-only application cookies and test the boundary with copied untrusted code on staging.
4. **P1:** Bound code/stdin/output/message sizes; permit one active run per worker. Test supported WASM memory limits and graceful allocation failure. Worker termination improves recovery, but browser workers alone do not provide a guaranteed process memory quota.
5. **P2:** Define clean-run semantics and fix interactive input replay. Test loops, large allocations, disabled tracing, nonterminating grading callbacks, interpreter reloads, and slow CDN startup on mobile hardware.
6. **P2:** Keep a deliberate Pyodide update/integrity process or self-host verified assets. A newer patch being available is not proof that the pinned release is vulnerable.

## 7. Performance and scalability

**Current state.** Server Components are used for layouts, navigation, and dashboard data. React request memoization reduces duplicate user/progress reads. The navigation now uses targeted XP queries rather than a global leaderboard (`components/nav.tsx:95–111`). Downloads stream, Python CPU runs on clients, and static assets have an `ASSETS` binding. These choices provide a reasonable foundation.

However, the shared layout reads a theme cookie (`app/layout.tsx:120`, `lib/theme.ts:13–15`) and renders authenticated navigation. OpenNext has no incremental cache override (`open-next.config.ts:6–14`). The dashboard still aggregates substantial history and runs several additional queries sequentially (`dashboard/page.tsx:53–91`). Request memoization is not a cross-request or cross-region cache.

**Observed measurements versus missing measurements:**

| Metric | Evidence available |
|---|---|
| Median cold-start/request latency | **Not measured.** No deployed invocation timings or cold-start sample provided. |
| Queries over 100 ms | **Unknown.** No slow-query telemetry; local query-plan inspection identifies scans, not production latency. |
| Worker bundle size/startup | **Unknown.** `.open-next/worker.js` and its referenced modules are absent. The entry file alone would not represent total upload size anyway. |
| Source curriculum size | `src/content/bundle.json` is **406,017 bytes**. This is source JSON size, not a measured client or Worker bundle contribution. |
| CSS size | `src/app/globals.css` is **37,654 bytes** of source. Tailwind v4/PostCSS is configured; emitted/purged CSS was not built or measured. |
| React Compiler | Not enabled in `next.config.ts`. It is an optional optimization, not a requirement for React 19 correctness. |
| D1 replicas | No `withSession` usage found; current adapter uses the primary binding. |
| File delivery | Authenticated streamed origin response; no verified edge-cache hit rates, Range handling, or conditional GET. |
| 10,000-concurrent capacity | **Not established.** No workload definition, representative data volume, staged load ramp, soak test, or cost profile. |

The global no-store header (`next.config.ts:26–29`) is conservative for private data but offers no deliberate public-page caching strategy. Do not infer that all fingerprinted JS/CSS are uncached: Next.js sets its own immutable-asset policy, and the adapter/asset path must be checked in actual responses. [Next.js cache headers](https://nextjs.org/docs/pages/api-reference/config/next-config-js/headers).

**A capacity model, not a benchmark.** Ten thousand open learning tabs are different from ten thousand simultaneous server requests: students may spend most time reading or executing Python locally. To make the launch target testable, assume each active learner makes one server action/navigation every 30 seconds. That is approximately **333 application requests/second**. At an illustrative ten SQL statements per request, the primary must handle about **3,333 statements/second**, before bursts and extra activity writes. Ten statements is an assumption to replace with traces, not a measured dashboard count.

Each D1 database processes queries serially; achievable throughput depends on their execution time, and overload queues can fill. A single primary should not be presumed to sustain this workload without measurement, summaries, and appropriate read distribution. [D1 concurrency model](https://developers.cloudflare.com/d1/platform/limits/).

The five-minute activity throttle, once corrected, has a separate budget implication: 10,000 continuously active users can produce approximately **2.88 million activity UPDATE attempts per day** at one per five minutes, before all learning writes and index maintenance. This is an upper steady-state scenario, not observed usage. D1 Free allows 100,000 written rows and five million read rows daily; enforcement began on 1 September 2026. Confirm the deployed plan and provision a realistic paid budget. [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [free-tier enforcement change](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/).

**Risk: High.** The architecture could support a large learner population, but this implementation has no credible evidence for 10,000 simultaneous active learners.

**Recommendations, in order:**

1. **P1:** Define realistic navigation/submission/upload rates, regional distribution, class-start login spikes, learner history size, and browser/device mix. Test new and long-lived accounts against production-scale synthetic history.
2. **P1:** Remove global history scans from normal learner requests; implement summary tables and indexed full-population rank lookup. Batch missed-review-card writes and aggregate inserts within D1 parameter limits. Parallelize independent reads where useful, but remember Promise.all does not make a single D1 primary execute SQL in parallel.
3. **P1:** Separate public curriculum/static rendering from user-specific state. Cache versioned public content and safe public leaderboard snapshots. Keep private responses and authentication decisions out of shared caches.
4. **P1:** Add D1 read sessions/replicas selectively; evaluate database/Worker placement using real latency traces. Preserve read-after-write behavior and immediate revocation semantics. Consider partitioning only if measured primary write throughput remains a bottleneck after optimization.
5. **P1:** Build the locked source, scan the complete Worker output, capture Wrangler dry-run upload size, and collect startup/CPU metrics on staging. Profile heavy imports and initialization before splitting code. Do not estimate cold starts from the source ZIP size.
6. **P1:** Ramp isolated staging from 100 to 1,000 to 5,000 to 10,000 active simulated learners, then run a peak/soak test. Include warm/cold caches, auth bursts, large uploads, deletion failures, and D1 overload recovery. Use headless browser cohorts separately for Pyodide responsiveness.
7. **P2:** Tune React Compiler, CSS/JS chunking, image handling, and CDN asset strategy after backend query and execution-boundary blockers are fixed. Measure user-visible impact rather than treating an enabled compiler as a scale guarantee.

## 8. Observability and monitoring

**Current state.** No explicit `observability`/trace configuration, telemetry exporter, client error tracker, health route, scheduled health check, or alert rules are included. `wrangler.jsonc` defines resources and routes only. Cloudflare can enable logs through account settings/defaults; logging being disabled in production is unverified. [Workers Logs configuration](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).

Application error pages log to the browser console (`app/error.tsx:13–15`). Sign-in/sign-up log caught errors (`actions/auth.ts:144,202`), while storage delete and navigation failures are suppressed. There are stored learning/activity/feedback metrics and an admin dashboard, but no demonstrated SLO monitoring, slow-query tracing, or D1/R2 quota alarm. The last-seen unit bug also undermines active-user reporting.

The SMS fallback logs sensitive message contents (`sms.ts:19`). Raw error objects may include more context than intended; no central redaction policy is apparent. Feedback itself stores detailed diagnostics, including full page URL and optional screenshot, in D1 (`actions/feedback.ts:111–142`).

**Risk: High.** An overloaded or partially failing deployment could look functional while accumulating failed writes, missing notifications, and undeleted objects.

**Recommendations, in order:**

1. **P1:** Make logging/tracing reproducible in each environment. Example configuration fragment, to validate against the locked Wrangler version:

   ```jsonc
   "observability": {
     "enabled": true,
     "logs": {
       "enabled": true,
       "invocation_logs": true,
       "head_sampling_rate": 0.1
     },
     "traces": {
       "enabled": true,
       "head_sampling_rate": 0.05
     }
   }
   ```

   These sampling rates are starting points, not sufficient coverage for all security events. Keep critical audit/error counters independently reliable. Tracing needs explicit enablement; `observability.enabled` alone currently enables logs, not traces. [Workers tracing](https://developers.cloudflare.com/workers/observability/traces/).
2. **P1:** Record request/trace IDs, release version, normalized route/action, status, CPU/wall latency, D1 duration/rows read/written, R2 operation class, and cleanup backlog. Exclude credentials, cookie values, OTPs, full request bodies, and unnecessary personal data. Apply consistent redaction to exception handling.
3. **P1:** Add alerts for sustained 5xx/1102 errors, D1 overload/quota failures, latency, login/SMS abuse, upload denial rates, R2 spend/retention growth, and failed deletion jobs. Route them to an accountable on-call owner with escalation.
4. **P1:** Provide a cheap health endpoint with no secrets; monitor it externally every 60 seconds. Use less frequent authenticated synthetic journeys to verify sign-in, a learning write, and file access. Avoid making each health request scan tables or write a heartbeat.
5. **P1:** Add client error reporting for React/runtime startup failures and worker termination, with source maps tied to releases and redaction. Distinguish expected learner Python errors from application failures.
6. **P2:** Choose Cloudflare-native dashboards or an OTel destination based on retention/query needs; third-party log hosting is optional. Review the announced trace-billing change during the 30-day window: Cloudflare currently lists billing from **1 October 2026**. [Trace pricing schedule](https://developers.cloudflare.com/workers/observability/traces/).

## 9. Deployment, CI/CD, and recovery

**Current state.** A lockfile and local build/deploy scripts are supplied. The deployment chain runs structural verification, preflight, OpenNext build, then deployment (`package.json:29`). It does not explicitly require lint, Vitest, browser tests, or the Worker bundle scanner.

No CI workflow is present in the archive even though `MANIFEST.md:27` lists `.github/workflows/ci.yml` and `docs/READINESS_REPORT.md:15` says CI was added. External CI and branch protection may exist, but are unverified. Only one Worker/database/bucket configuration is supplied; there is no separate staging or per-PR resource configuration.

The runbook does recommend manual checks, a D1 export, and keeping the previous Worker (`docs/CLOUDFLARE_DEPLOYMENT.md:64–79`). It does not demonstrate a five-minute rollback, give a tested complete restore sequence, or define RPO/RTO. The import tool has the transaction-wrapper defect described in section 2 and omits later notification/leaderboard tables from `TABLE_ORDER` (`script/import-sqlite.ts:12–27`), so it is not a complete backup/restore tool for the current site.

Secrets are documented as `wrangler secret put` inputs; this is a good deployment pattern. The actual archive still contains sensitive local material, contrary to its manifest. There is no supplied SBOM, dependency-scan result, build attestation, token permission inventory, or secret-rotation drill.

**Risk: High.** The current evidence establishes tooling intentions, not a repeatable controlled production release.

**Recommendations, in order:**

1. **P0/P1:** Produce source-only release packages and scan the final archive, not just Git-tracked files. Fix the credential handling issue in section 4.
2. **P1:** Restore or create CI with a frozen clean install, typecheck, zero-warning lint, tests, content validation, clean OpenNext build, bundle scan, and runtime/browser smoke tests. Require these checks on the exact commit/artifact promoted to production. Protect deployment credentials and use short-lived/scoped CI tokens where supported.
3. **P1:** Create a separate staging Worker, D1, R2, OAuth callback, and SMS test transport. Keep previews on synthetic data and environment-specific secrets. Use PR previews where useful; they are not a substitute for D1/R2 integration testing.
4. **P1:** Document and rehearse Worker rollback and D1/R2 data recovery as different operations. Worker version rollback does not restore bound storage contents. Use expand/contract migrations to keep old/new app versions compatible, and record the exact known-good deployment/version. [Worker version behavior](https://developers.cloudflare.com/workers/versions-and-deployments/), [rollback mechanism](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/).
5. **P1:** Define a five-minute Worker rollback target, data RPO, and a realistic data-restore RTO. Rehearse D1 Time Travel/export recovery and reconcile writes/object keys across the rollback window. Validate the account's available retention and avoid restoring live data simply to test a runbook. [D1 recovery](https://developers.cloudflare.com/d1/reference/time-travel/).
6. **P1:** Inventory deployment permissions. Grant only the resources/actions required, separating migration/import access from routine deployment where feasible. Do not assume D1 read-only access is enough for migrations or that every Cloudflare permission supports per-Worker resource scoping; verify the actual token policy.
7. **P2:** Add dependency/advisory scanning, an SBOM and artifact hashes, secret scanning, release provenance, and documented Google/SMS credential rotation. No vulnerable dependency version is asserted without a verified advisory. A `SESSION_SECRET` rotation procedure is not applicable to the present opaque-session design; session invalidation is a database operation.

## 10. Edtech integrity, privacy, accessibility, and learner operations

**Current state.** Most mutations derive user identity from the session; private progress/file access has ownership checks. Privacy/terms pages exist, feedback can be submitted, and administrators can disable accounts or remove appropriately shared files. These controls matter. The central integrity problem is that authenticated ownership is mistaken for proof that a submitted result is true.

### Grades, XP, and certificates

`submitQuiz` accepts `score`, `total`, `targetId`, and client `correct` flags and writes them directly (`actions/learn.ts:128–150`, `queries.ts:817–838`). The schema does not require score ≤ total, a canonical target, or answers matching the issued exam (`scoring.ts:200–215`). XP uses these stored scores (`queries.ts:841–869`). An authenticated learner can inflate their own score or invent targets to distort leaderboard standing.

`submitExercise` accepts client `passed` and `solutionViewed` flags (`actions/learn.ts:78–101`). Moving Python into a Web Worker does not make those flags trustworthy. Persistent exercise XP uses distinct passed exercise IDs, so duplicate concurrent first-pass activity is not itself proof of multiplying stored XP.

Certificate eligibility depends on completed lessons and the stored `final:all` result (`certificate/page.tsx:24–35`). Its “verification” ID derives from the user ID and lesson timestamp (`41–45`), with no issuance table or verification route. The certificate threshold is 70%, while the course/final-exam copy states 80% (`course/page.tsx:225`, `exam/final/page.tsx:41`). A printable page or deterministic ID does not provide third-party authenticity.

**P0/P1 fix:** Issue a server-side attempt tied to user, curriculum version, canonical scope, and question IDs. Accept choices only, compute the score from server-owned data, enforce one finalization, and award bounded XP idempotently. A suitable action contract is:

```ts
type QuizSubmission = {
  attemptId: string;
  selections: Array<{ questionId: string; chosenOptionId: string }>;
};
// Server validates ownership, expiry, issued questions and duplicate choices;
// computes score/total; atomically finalizes the attempt and eligible award.
```

Keep exam answer keys out of pre-submission client props when assessment integrity matters. Preserve browser-only Python by treating coding verdicts as self-reported practice, and gate verified certification on a server-scored or explicitly human-verified assessment. Do not put a signing key in the browser or claim a browser signature proves execution.

Create immutable issuance records with random unique IDs, curriculum/qualifying-attempt references, issue date, name snapshot, and revocation state. Offer minimal public verification fields. A random lookup ID plus an authoritative record is sufficient; cryptographic signing is needed only if offline verification is a requirement. Use one shared passing-policy constant.

### Leitner review and notifications

The Leitner ladder is coherent: 10 minutes, four hours, one, three, seven, sixteen, and thirty-five days; due dates use the server clock (`lib/review.ts:22–30,51–69`). Reads are user-scoped. However, the action trusts `correct`, permits replay without checking whether the card is due, and updates from a prior read (`actions/learn.ts:178–188`, `queries.ts:1758–1780`). Missed questions use submitted array positions rather than verified stable question IDs (`learn.ts:159–164`).

Notification reads/dismissals are stored server-side for the acting user; creation/deletion require admin. Users cannot clear another user's notices through those actions. But the unread count is calculated only from the newest 20 returned rows (`queries.ts:2529–2530,2567–2572`), allowing false zero when older notices remain unread. Optimistic UI changes do not consistently handle action errors. A concurrent release-notification insert can also hit the new unique index and suppress navigation data inside a broad catch (`queries.ts:2834–2850`, `nav.tsx:100–111`).

**P1/P2 fix:** Validate review choices, membership, due time, and expected schedule revision; update atomically. Use stable question IDs and curriculum versions. Calculate total unread independently of feed pagination, restrict single-notification writes to visible notices, handle optimistic failures, and make release announcements conflict-safe or seed them during deployment. Mandatory acknowledgements, if needed, should be separate from ordinary dismissible notifications.

### Student privacy, deletion, and sharing

The privacy headline says code is not sent to external servers (`privacy/page.tsx:34`), while exercise code is stored in D1 (`queries.ts:804–810`). The accurate distinction is local execution with transmitted/saved progress and submissions. Feedback includes IP/location headers, device information, full URL, and optional user-supplied screenshots (`actions/feedback.ts:111–142`); that diagnostic collection is not explained in the collection list (`privacy/page.tsx:51–66`).

The policy promises complete account-data purging, but feedback uses `ON DELETE SET NULL` (`db/schema.ts:424–427`), preserving identifying text/diagnostics/screenshots after user deletion. Failed R2 cleanup can preserve more data. Ordinary signout revokes only the current session, despite the policy's all-device wording (`privacy/page.tsx:108`, `session.ts:108–113`).

Drive recipient checks are sound at the origin, but “Open in Playground” links point to an owner-only loader (`shared-file-list.tsx:117–125`, `playground/page.tsx:25–47`). A legitimate recipient can download yet sees starter code in Playground. Generic feedback/admin disable/delete exist; a file-specific reporting/quarantine flow does not.

**P1/P2 fix:** Correct privacy claims; minimize/redact diagnostic URLs and personal data; define retention/erasure handling for D1, R2, and backups. Purge or redact identifying feedback on account deletion under the chosen retention policy. Support recipient read-only opening/Save a copy while preserving owner-only overwrite. Add file reporting/quarantine with explicit review permissions rather than opening every private file to administrators. Determine learner-age/institution requirements before claiming compliance with any particular law.

### Accessibility

There is a skip link, semantic certificate HTML, accessible review status, and several labeled controls. AA compliance remains unverified. Source gaps include missing live announcements for execution status/output (`playground-client.tsx:923–966`, `code.tsx:326–333`), an unassociated lesson stdin label (`code.tsx:295–304`), and missing adjustable-separator value attributes (`playground-client.tsx:890–905`). Editor keyboard exit, contrast, zoom, and printed PDF reading order need actual testing.

**P1 fix:** Add concise run-complete/error announcements and a named output region, associate labels, expose divider values, and test keyboard-only and screen-reader paths. Run automated accessibility checks plus NVDA/VoiceOver/manual testing. Do not announce every output line or infer PDF accessibility from semantic on-screen HTML alone.

**Risk: High. Priority order:** assessment trust → execution boundary → certificate policy/issuance → privacy/erasure and core accessibility → review/notification correctness and moderation workflows.

## 11. Documentation and maintainability

**Current state.** `AGENTS.md` usefully documents dual runtimes, no boot DDL, async queries, native R2/D1 bindings, storage limits, browser-only Python, and verification commands. The developer guide covers installation, migrations, seeding, and native-addon troubleshooting. Complex modules have substantive explanatory comments. TypeScript strict mode is enabled (`tsconfig.json:7`), and promise-safety linting is configured.

| Concern | Evidence and recommendation |
|---|---|
| Documentation drift | `VERIFICATION_REPORT.md` describes 16 files/88 tests and three migrations; other docs say 21 suites/123+. Current source contains 23 Vitest files and seven migrations. Date every release report and regenerate it from the exact released commit. |
| Manifest accuracy | The manifest lists absent CI and claims secrets/databases/uploads are excluded, contradicting this ZIP. Add automated checks of the final deliverable. |
| Runbook names | Deployment/import docs still use `pyquest-db`/placeholder configuration while current scripts/config use another database name. Make resource selection consistent and explicit. |
| Invariants versus code | Single-admin policy conflicts with manual promotions; storage budget wording confuses R2 billing; storage comments still describe an S3-credential path (`storage.ts:182–185`) even though native bindings are implemented. Update after agreeing the intended behavior. |
| API contracts | Actions have partial TypeScript/Zod contracts and prose, but no complete endpoint/action catalog. Add auth, validation, error, idempotency, and ownership guarantees. OpenAPI is useful for route APIs, optional for internal Server Actions. |
| Type escape hatches | `client.ts:143` casts the local driver through `unknown` into a D1 type; `content/index.ts:147` asserts the compiled JSON shape. Strict TypeScript does not validate these runtime contracts. Add adapter/content schema validation tests and generated environment types. |
| Test scope | Many useful SQLite, password, file-sharing, notification, and mocked R2 tests exist. `tests/storage-d1.test.ts` checks metadata/source patterns, not actual D1 runtime transactions. Certificate authenticity, hostile Python isolation, race/failure cases, and scale are not demonstrated. |
| E2E setup | OTP helpers read `/tmp/pq-e2e-server.log` (`tests/e2e/helpers.ts:116–140`), but the supplied Playwright server command does not capture stdout there (`playwright.config.ts:45`). Use a test-owned SMS transport or explicit log fixture. |
| Coverage | Coverage tooling is declared, but no coverage report/threshold is supplied. Coverage percentage is **unknown**. Test counts cannot establish it. |
| Code ownership | `queries.ts` has 2,854 lines and 126 async exports. Split by domain after blockers are addressed, retaining one driver boundary and shared invariants. Avoid a wholesale rewrite during hardening. |

**Risk: Medium for maintainability; release enforcement remains High under section 9.** A new developer has useful orientation, but successful contribution within two days is not demonstrated until clean setup, test transport, and resource-name drift are resolved.

**Recommendations, in order:** **P1** restore trustworthy executable release/runtime gates and fix fixture setup; **P2** refresh the architecture/runbooks/API inventory, document measured security parameters, set critical-path branch coverage thresholds, and assign domain ownership. Preserve working architectural invariants while correcting those that conflict with code or current platform behavior.

## Verification ledger

| Check | Result in this audit | Meaning |
|---|---|---|
| Source preservation | 586 original files compared against the archive; zero changed | Application/source inputs remain intact. |
| Structural readiness | **PASS**, exit 0; `node script/verify-readiness.mjs`, 126 async exports | Exact underlying `pnpm verify` script; source/text checks only. |
| Fresh migrations | **PASS** on synthetic SQLite; all seven applied, integrity `ok`, no FK violations | Not a hosted D1 migration or existing-data upgrade test. |
| Storage counters/race | **Reproduced** with extracted queries and synthetic data | Delete/overwrite counter bypass and concurrent overshoot established at algorithm/SQL level. |
| OAuth return path | **Reproduced** with local URL parsing | Post-login external redirect behavior; no live login attempted. |
| Placeholder OAuth linking | **Reproduced** using extracted function and mocked synthetic database | Conditional linking defect; verified mailbox control in production not established. |
| DB state races | **Reproduced** via synthetic SQL interleavings; local transaction behavior tested with a shared-connection analogue | Source-level findings, not a full Drizzle/workerd integration test. |
| Dependency install | **BLOCKED**: frozen offline install lacked locked `bcryptjs` tarball; `ERR_PNPM_NO_OFFLINE_TARBALL` | Environment/dependency availability, not an application test failure. |
| Typecheck / lint / Vitest | **BLOCKED** by missing dependencies/executables | No fresh pass/fail assertion about application code. |
| OpenNext build / bundle scan | Build not run; scan finds absent `.open-next` | Current bundle compatibility/size cannot be certified. |
| Browser/Pyodide E2E / coverage | **NOT RUN / NOT MEASURED** | No browser-sandbox, WCAG, or coverage percentage claim. |
| Production smoke/load/rollback tests | **NOT RUN** | No live capacity, latency, current deployment, or recovery-time claim. |

Static inventory: **23 Vitest files with 146 lexical test declarations**, plus **10 Playwright specification files with 109 declarations**. These are source counts, not executed totals; parametrization can change runtime counts. The older verification report is dated 2 September 2026 and explicitly marks browser E2E unrun and live D1/R2 tests operator-required (`docs/VERIFICATION_REPORT.md:3–18`).

## Go/no-go score

**42/100 — NO-GO for the requested scale.** This is a transparent engineering judgment of demonstrated readiness, not a CVSS score, uptime forecast, or load-test result.

| Dimension | Earned / possible | Basis |
|---|---:|---|
| Edge architecture | 12 / 15 | Correct native-binding/dual-runtime direction; fail-closed and generated-type gaps |
| Authentication/security | 7 / 20 | Sound token/OAuth primitives; exposure, abuse and recovery weaknesses |
| Data and assessment integrity | 5 / 15 | Ownership/constraints exist; client grades and concurrency defects remain |
| Python/runtime isolation | 5 / 15 | Client execution and ordinary loop/output guards; no enforceable trust boundary |
| Scale/performance | 4 / 15 | Some caching/streaming; heavy primary reads and no measured capacity |
| Operations/release recovery | 3 / 10 | Basic scripts/runbooks; no reproduced CI/staging/monitoring/restore evidence |
| Maintainability/testing | 6 / 10 | Extensive docs and tests; stale evidence, incomplete runtime coverage |
| **Total** | **42 / 100** | **Release blockers remain** |

A tightly controlled pilot can be reconsidered after immediate containment and critical-path fixes. Successful historical deployment alone is insufficient evidence to expand traffic or make verified-certificate claims.

## Top five issues to fix immediately

| Order | Issue | Required immediate action | Exit evidence |
|---|---|---|---|
| 1 | Sensitive credentials, user data, and raw sessions in the archive | Determine production overlap; rotate affected credentials, revoke exposed sessions, stop distributing runtime data | Rotation/revocation records and a clean scanned release package |
| 2 | Client-controlled quiz scores, exercise verdicts, and certificate eligibility | Stop accepting client scores as authoritative; restrict verified-certificate issuance until trustworthy assessment exists | Tampered scores/targets/replayed attempts rejected; canonical awards and issuance tests |
| 3 | Untrusted Python runs in the authenticated application origin | Isolate execution origin and introduce a disposable worker/watchdog | Copied code cannot access app data; hostile/long grading runs terminate with UI responsive |
| 4 | Authentication/recovery/SMS and feedback abuse controls are incomplete | Apply account/IP/destination budgets, atomic recovery handling, and production-safe SMS behavior | Parallel guess/resend/reuse tests pass; no OTP logging; recovery proofs invalidated after changes |
| 5 | R2 quotas can be bypassed and objects can escape cleanup | Limit writes until one durable admission/accounting/cleanup service covers every entry point | Overwrite/delete cannot erase usage; near-cap races and injected failures reconcile correctly |

These are immediate blockers with High impact and a conditional Critical exposure. Database scaling, CI, telemetry, and recovery gates also remain mandatory before the 10,000-concurrent launch.

## 30-day improvement roadmap

| Period | Main work | Owner(s) | Milestone / acceptance evidence |
|---|---|---|---|
| **Days 1–7: containment and trustworthy boundaries** | Assess/rotate exposed credentials; invalidate sessions as needed; clean release packaging; throttle auth/SMS/feedback; disable unsafe certificate claims; design/implement server-scored quiz attempts; isolate Python runner and add deadline; provision separate staging and basic alerts | Security/backend lead, frontend lead, platform owner | Clean artifact; no production-valid exported credentials; rejected forged/replayed quiz submissions; runner cannot read app data; no production OTP logs; current CI gates executable |
| **Days 8–14: atomic data and storage** | Durable quota reservations/operation ledger; overwrite version checks; upload/deletion outbox and reconciliation; fix timestamp units; atomic lesson/recovery/review changes; hosted password-policy/work-factor validation and upgrades; repair D1 import and rehearse migrations; implement canonical certificate policy/issuance | Backend/storage lead, data/platform owner | Near-cap concurrency and fault injection pass; no lost completion or reused recovery proof; disposable D1 import/upgrade verified; password policy supported on hosted runtime; deletion backlog observable; activity-write budget measured |
| **Days 15–21: scale and learner trust** | Summary tables/indexes; full-population rank; selective D1 read sessions; public caching; profile complete Worker/asset output; staged 100→1,000→5,000 load ramp; privacy/erasure changes; core accessibility and sharing fixes | Backend/performance lead, frontend, product/privacy owner | D1 rows/request and query latency recorded; ranks beyond 1,000 work; no private cache leaks; erasure covers feedback/objects; keyboard and screen-reader critical journey passes |
| **Days 22–30: prove operations and launch decision** | 10,000-active-learner workload plus peak/soak; controlled D1/R2/external-service failures; Worker rollback and data restore drills; alert/on-call exercises; final runtime/browser/regression checks; refreshed docs/SBOM/dependency scans | Platform/SRE owner, engineering lead, QA | Signed release evidence for exact artifact; SLO/cost results under agreed workload; Worker rollback ≤5 min demonstrated; agreed RPO/RTO verified; no unresolved P0/P1 blockers |

**Proposed launch gates to agree and measure:** core application p95 ≤500 ms and p99 ≤1.5 s excluding first Pyodide download and bulk transfer; unexpected 5xx rate <0.1% during the defined steady/peak workload; no unauthorized reads, duplicate awards, lost completion updates, quota overshoot, or unreconciled object loss in fault tests. These are proposed acceptance targets, not existing results. Set a separate first-run Python/mobile performance target and explicit cost ceiling from actual learner behavior.

Require at least a two-hour peak soak and a longer representative operating window, including cache refresh, retention/cleanup jobs, and classroom login bursts. A simple 10,000-connection health-endpoint test does not satisfy the learner workload target.

## Cloudflare-specific optimizations and corrected assumptions

| Topic | Action for this codebase |
|---|---|
| Compatibility | Keep the currently compliant 2 September date; update with staging tests and generated types. |
| Native bindings | Preserve D1/R2 bindings and lazy local-only native imports; fail clearly if production bindings are missing. |
| Runtime limits | Size the complete upload and test CPU/memory against the current plan. Current docs list 128 MB per isolate, a one-second startup limit, and a 64 MiB uncompressed Worker limit; Free HTTP CPU is 10 ms, while Paid defaults to 30 seconds and permits higher limits. The old universal 50–100 ms assumption is unsuitable. [Current Workers limits](https://developers.cloudflare.com/workers/platform/limits/). |
| D1 metering | Monitor scanned/written rows, not just returned rows or request count. Batch within limits, replace global scans with summaries, and provision for the repaired activity throttle. |
| Read replicas | Use request-scoped D1 Sessions in the adapter, not a globally shared session/bookmark. Define consistency for authorization, revocation and read-after-write. |
| Upload memory | Stream bounded bodies with admission/backpressure; retain the existing streamed download path. Native R2 accepts streams and ranged reads. [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/). |
| R2 budget | Separate retained storage, Class A writes and Class B reads; account for other writers and pending/orphan objects. Use a safety margin in correctly defined units. |
| Public assets | Preserve static-asset anonymous CORS, verify immutable caching at the deployed edge, and keep authenticated file responses private. |
| Observability | Explicitly enable logs and traces, use release/request IDs, redact secrets, sample routine events, and set independent reliable alerts/security records. |
| Recovery | Retain compatible Worker versions and independently rehearse D1/R2 recovery; a code rollback cannot reverse data changes. |
| Runtime evidence | Use the locked Next/OpenNext/Wrangler toolchain in CI and `workerd` tests. Re-run hosted staging crypto/D1/R2 checks because Node-only tests cannot establish production parity. |

**Launch decision:** retain the Workers/OpenNext/D1/R2 architecture, fix the identified trust and correctness boundaries, and expand only when the revised build meets the measured release gates above.
