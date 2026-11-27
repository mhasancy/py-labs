# P2 implementation — v1.7.0

Date: 2026-09-07. Baseline: the completed v1.6.0 P0/P1 source, followed by this P2 implementation. The original `PyLabs-Production-Readiness-Audit.md` is Markdown without pages; references use its actual sections. P2-1 through P2-12 below are the requested implementation areas, not newly invented original audit IDs.

The ZIP contains every source file. `CHANGED_FILES.md` identifies `[NEW FILE]` and `[UPDATED]` paths relative to v1.6.0. `COMPLETE_UPDATED_FILES.md` reproduces their complete final text for copying. The P0/P1 implementation remains included, with real query implementations moved into domain modules and compatibility exports retained.

## P2-1 — database performance (§2, §7)

Migrations `0014_performance_indexes.sql` and `0015_summary_tables.sql` add only missing schema-appropriate indexes, daily activity and analytics summaries, job leases and a bounded leaderboard snapshot. Existing migration 0011 already owns authoritative XP/completion summaries; `user_learning_totals` exposes those totals through a view instead of maintaining a second conflicting XP balance. SQL triggers update summaries atomically with learning/file/user events, including deletion. Server code cannot award extra XP by calling a summary function.

`src/db/summary-queries.ts`, the learning/analytics/admin query domains and `src/jobs/update-summaries.ts` replace remaining full-history dashboard/admin work with indexed summaries. The dashboard reads independent data concurrently and streams slower sections. The hourly job refreshes today's stats and leaderboard, then catches up at most two missing/stale dates from the preceding 31 closed UTC days. Midnight finalizes yesterday. Oversized aggregations fail visibly without publishing partial results; older backfills are an explicit operation. See `DATABASE_PERFORMANCE.md` for the 100,000-row daily budget and job recovery.

**Migration:** apply 0014 then 0015 after existing 0001–0013. The user prompt's 0010/0011 filenames would collide with deployed P1 migrations and are deliberately not reused. Backfill performs one historical scan: rehearse its time and D1 row cost before production. Retain additive tables during code rollback; explicit inverse scripts and prerequisites are in `MIGRATION_ROLLBACK.md`. The measured local query comparison is in `PERFORMANCE_IMPROVEMENTS.md`.

## P2-2 — D1 read distribution and consistency (§2, §7)

`src/db/database-session.ts`, `src/db/client.ts` and `src/lib/database-request-context.ts` implement actual D1 `withSession()` handles and bookmarks. The Worker entry and API context establish request-scoped storage; all existing query functions reach this scoped driver without forcing every action to pass an incompatible new positional argument. There is no global connection/session/bookmark shared across users. Cached prepared readers resolve their current session at execution, including after writes. Concurrent write completion cannot return an older bookmark.

Authentication, recovery, ownership, file authorization, certificate checks and public leaderboard eligibility remain primary reads. Explicit display-only helpers can use replicas. Completed primary operations invalidate the replica cursor; the next display read establishes a primary barrier. This replaces the requested five-second heuristic with native bookmark consistency rather than claiming elapsed time proves replica freshness. Read handles reject mutations. Public cached curriculum uses no DB context and emits no bookmark or request identity.

**Configuration:** enable native read replication for the existing D1 database in Cloudflare. Do not create an independent `DB_READ` database: D1 replicas are attached to one database and selected through Sessions API, not a manually synchronized second binding. `D1_READ_REPLICAS.md` documents placement/lag measurements, bookmarks and stale-data exclusions. No replica has been provisioned by this source change.

## P2-3 — React Compiler and bundles (§7)

The installed Next 16 stable `reactCompiler: { compilationMode: 'infer' }` option and pinned Babel compiler are enabled. React compiler diagnostics use the current React Hooks ESLint integration. Dashboard Server Components stream actual heavy sections with loading skeletons; no fabricated client chart is added. Tailwind v4 CSS source exclusions omit test/generated paths. Immutable assets receive the appropriate cache headers, while development avoids custom immutable caching.

`script/analyze-bundle.ts` runs a Wrangler deployment dry-run and measures the actual deployable modules against 64 MiB uncompressed. It separately inventories `.open-next` and all emitted browser JS/gzip, explicitly distinguishing those totals from one page's initial payload. Source maps and dependency aliases are not counted as deployed JavaScript. Release and browser harnesses use cold builds with persistent Turbopack build cache disabled; development caching is unchanged.

**Configuration:** install the frozen updated lockfile; run `pnpm build:cf`, `pnpm analyze:bundle`. Browser and Worker builds share `.next` and must run sequentially. Bundle changes are measured, not assumed to shrink because the compiler is enabled.

## P2-4 — caching (§5, §7)

`src/lib/cache-strategy.ts`, `public-curriculum.ts` and the two real curriculum routes publish an explicitly whitelisted public catalog. `/api/curriculum/latest` resolves a content hash with short caching; `/api/curriculum/[version]` serves immutable content with ETag validation. Private answer keys, exercises/solutions, full assessment pools and account state never enter this response. Native Cloudflare Cache API entries contain only public responses.

`src/lib/cache-invalidation.ts` and `script/purge-curriculum.ts` provide a bounded, exact-origin selective purge through Cloudflare's API. Authenticated dashboard HTML retains private/no-store because it contains session-dependent navigation and a fresh CSP nonce. The proposed five-minute dashboard cache would permit stale account state and nonce reuse, so it is not applied.

**Configuration:** the purge operator alone sets `CLOUDFLARE_CACHE_ZONE_ID` and a least-privilege `CLOUDFLARE_CACHE_PURGE_TOKEN`; neither belongs in browser variables. See `CACHING_STRATEGY.md` for deployment, invalidation and cache/privacy tests.

## P2-5 — observability (§8)

`src/lib/logging.ts` provides structured request context, UUID correlation and sensitive-field redaction. Every HTTP route uses `withApiContext`; API errors retain proper framework redirect semantics. Health provides minimal liveness and authenticated dependency readiness with `ok`, `degraded` or `error`; readiness checks new migrations as well as D1/R2/config. It is never cached. Public curriculum deliberately omits per-request response identity so it remains safe to cache.

Wrangler enables invocation logs at 10% and traces at 5% in production and staging. Durable fixed-cardinality operational counters and maintenance failure handling remain intact. `ALERTING_RULES.md` gives error/latency/quota/auth/upload thresholds and queries; `docs/monitoring/pingdom-check.json` specifies a 60-second public health check with three-failure confirmation. The authenticated readiness monitor uses the protected token through operator configuration.

**Operations:** install monitors, connect recipients, verify alert delivery, set retention and review provider cost. Committing a JSON monitor definition does not create a monitor or prove alerts reach someone.

## P2-6 — accessibility (§10 accessibility)

Code/output labels, error alerts, execution announcements, two skip links and keyboard-operable splitters are implemented in the real editor, Playground and layout components. CodeMirror's native screen-reader label is applied to both desktop textarea and mobile contenteditable editors. The latter also expose textbox/multiline roles. Escape returns focus to Run. Light theme semantic colors and dark editor comments were corrected against actual backgrounds; no axe rules are disabled to obtain a pass.

`tests/accessibility.test.ts` runs Playwright with axe on authenticated light/dark dashboards and public Playground, checks images, skip links, splitter bounds and editor focus on desktop/mobile. Numeric contrast regression tests complement browser scanning. `ACCESSIBILITY_REPORT.md` records the executed results and the remaining screen-reader, zoom, supported-browser and institutional acceptance work.

**Breaking changes:** none to account data. Visual palette changes improve contrast. WCAG conformance is not certified by an automated scan alone.

## P2-7 — API catalog (§11)

`openapi.yaml`, `redocly.yaml`, `API_REFERENCE.md` and `API_CONTRACTS.md` cover all real HTTP routes plus a separately identified inventory of Server Actions. The shipped catalog has ten HTTP path templates and sixty exported actions, validated against source. Internal Next Server Actions are not misrepresented as stable REST endpoints. Ownership, validation, rate budgets, retries and finalization guarantees are documented.

**Commands:** `pnpm docs:validate` uses the installed Redocly `lint` command. No speculative `/api/sign-in` endpoint or changed action signature is introduced. External clients must use only documented HTTP APIs.

## P2-8 — tests and quality gates (§9, §11)

Vitest V8 coverage measures all first-party TypeScript behavior under the driver, query domains, jobs, libraries, actions and HTTP handlers. Global minimums are 70% lines/functions/statements and 60% branches; password code requires 95% on every metric. The independent analyzer validates the report. Full React rendering and vendored runtimes are separate browser gates, not hidden behind the Node coverage percentage.

Critical-path tests exercise real signup, progress, issued quiz scoring/certificates, file upload/share/read/revoke, recovery and session invalidation against newly migrated synthetic databases. The retained production login policy admits ten attempts; the eleventh is denied, rather than silently changing policy to fit the prompt's six-request example. Browser servers now own unique disposable database/upload directories so interrupted runs cannot contaminate future tests.

**Commands:** `pnpm test:coverage:check`, `pnpm test:security`, `pnpm test:integration`, `pnpm test:a11y`, `pnpm test:runner` and `pnpm test:worker`. CI's `verify` job fails on unmet coverage gates; CI does not store coverage or evidence artifacts. See `TESTING_EVIDENCE.md` for actual counts and scope.

## P2-9 — runbooks and architecture (§9, §11)

`AGENTS.md`, `README.md`, the architecture/API docs, deployment checklist, Cloudflare deployment guide, migration/rollback guide and incident response runbook now describe the implemented domain boundaries and commands. Resource names are taken from the supplied Wrangler configuration; unrelated example `pylabs.edu` domains are not installed as live routes. Secrets, monitoring and environment-specific IDs remain operator configuration.

**Operations:** use expand/contract migration order, rehearse restore and preserve durable accounting/erasure when rolling application code back. Signed hosted drill evidence is still required. The release ZIP is a source artifact, not proof of production rollback or provisioned infrastructure.

## P2-10 — dependencies and secrets (§4, §9, §11)

Native pnpm tooling generates production and full build/development CycloneDX 1.7 inventories. `script/validate-sbom.mjs` validates their schema and graph. Weekly CI scans the full dependency tree, including build tooling. The source and history scanning wrappers run checksum-pinned Gitleaks and TruffleHog binaries, redact tool output and disable external credential verification. Allowances identify only exact synthetic URI-rejection test fixtures; all test files remain scanned.

`generate-sbom.sh --stage` explicitly stages validated inventories when requested. Ordinary generation does not unexpectedly commit files. `CREDENTIAL_ROTATION.md` documents real credentials used by this app, including session bearer revocation; it does not invent a required `SESSION_SECRET` for opaque database sessions.

**Migration/operations:** the clean source ZIP excludes Git history and runtime data. Existing local history correctly triggers three historical credential-fallback findings; those findings are not suppressed or rewritten. Operators importing an old repository must resolve its history and rotate any affected credentials. Current-source scan and full-history scan are distinct checks. `DEPENDENCY_MANAGEMENT.md` documents cadence and triage.

## P2-11 — domain refactor (§11)

Real SQL implementations now live in `src/db/queries/{users,auth,learning,files,notifications,certificates,analytics,admin,sessions}.ts`. The index and old query/certificate entry points are compatibility exports; functions are not duplicated behind cosmetic wrappers. Production actions/routes import specific domains. Domain tests exercise real behavior and verify exports/cycle boundaries. Same-timestamp notification ordering is deterministic.

**Breaking changes:** none for existing importers of compatibility paths. New code should use domain imports. The driver remains the sole runtime/transaction boundary; SQL and authorization must not be copied into components. `ARCHITECTURE.md` and `P2_DOMAIN_REFACTOR.md` give the map.

## P2-12 — privacy and retention (§10 privacy, §11)

Self-service deletion requires recent authentication, exact confirmation, rate admission and a same-statement live-session recheck. Administrator accounts cannot use learner self-service deletion; operator transfer and erasure follow the documented support procedure. Durable deletion triggers queue owned R2 objects before removing account/file/share/session/notification/learning metadata. Physical deletion retries; access ends immediately. Identifying feedback prose is erased rather than retaining it under a misleading anonymity label. Aggregate accounting retains no user identity.

Privacy/terms explain browser-isolated Python, optional code storage for progress, retention, deletion exceptions, age/acceptable-use and processor boundaries. A validated optional server-only `PRIVACY_CONTACT_EMAIL` supplies the privacy contact; the existing support path remains available after account deletion. `DATA_RETENTION.md` and `PRIVACY_IMPACT_ASSESSMENT.md` document data flows, processors, institutional considerations and outstanding legal decisions.

**Operations:** configure the real privacy contact and review applicable institution/age/legal terms. GDPR/CCPA/COPPA compliance and processor agreements require organizational assessment; this source change does not certify them.

## Current platform choices checked against primary documentation

- [D1 read replication and Sessions API](https://developers.cloudflare.com/d1/best-practices/read-replication/): one database with native sessions/bookmarks.
- [Next React Compiler configuration](https://nextjs.org/docs/app/api-reference/config/next-config-js/reactCompiler): stable root option for the installed framework.
- [Workers upload size limit](https://developers.cloudflare.com/workers/platform/limits/#worker-size): actual deployable bundle budget; [September 4, 2026 change](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/) raised the uncompressed limit to 64 MiB.

No hosted capacity or compliance result is inferred from these configuration changes. Complete the deployment checklist with real infrastructure measurements before approving 10,000 concurrent active learners.
