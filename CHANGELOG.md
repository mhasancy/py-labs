# Changelog

All notable changes to the **PyLabs** platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

## [2.0.0] - 2026-11-28

- Three released courses (Python Foundations, Practical Python, Python in Depth), each with six modules, module exams, its own final exam and certificate (`/courses`, `/course/[courseId]`).
- The Lab (`/lab`, `/lab/module/[moduleId]`): coding practice requires sign-in, a module's labs unlock once every lesson in it is complete and every lesson quiz has a verified attempt, and passes are self-reported practice with no XP.
- Lesson pages hold learning only: hands-on activities in every Python Foundations lesson (toolkit cards, tap-to-inspect lines, playground presets, code tours, guess cards, misconceptions), with the quiz on its own page (`/quiz/[lessonId]`) and spaced review of missed questions.
- XP ledger and seasons (migrations 0030 to 0034): every award is one `xp_ledger` row, XP comes only from verified learning, retakes pay only the improvement, seasons are fixed UTC thirds, and season and all-time leaderboards rank live eligible learners. Season badges and levels are display-time views. See [XP_SEASONS_PLAN.md](docs/XP_SEASONS_PLAN.md).
- Design system tokens across the app ([DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)).
- Privacy policy and terms updated to describe the XP history, season standings, public leaderboards, Lab and the 300-second program lifetime.

Apply all outstanding migrations through **0034** before running this code. The list below was written while 2.0.0 was in progress; where it conflicts with the points above (for example browser-checked exercise XP or the name penalty), the points above and [AGENTS.md](AGENTS.md) describe current behavior.

- Local pre-commit hook (script/git-hooks/pre-commit) blocks direct commits to main so changes go through a PR and CI.
- Migration **0026_drop_progress_backups.sql** irreversibly drops the 16 `backup_*` tables that 0022 created, because account erasure never reached them (audit F007). Export them to access-controlled storage before applying it only if an archive is wanted.
- Migration **0027_xp_ledger_completeness.sql** records a ledger event for each quiz receipt and lesson completion from now on, counts them in daily XP without applying them twice, and adds a backfilled `other_xp` counter that the leaderboard reads instead of summing each learner's event history (audit F016). Earlier awards are not backfilled.
- Remediation of the [2026-09-24 audit](docs/audit/production-readiness-audit-2026-09-24.md), F001–F023: learner data purged from Git history (F001); admin-assisted recovery bound to a reference code shown only in the requesting browser (F002); no answer keys on lesson pages or flashcards (F003); server-owned exercise XP and hint/solution penalties (F004); worked-example, lesson-timer and name-reward XP farming and races closed (F005, F006, F014); escaped breadcrumb JSON-LD (F008); sessions refused after 90 idle days (F010); `__Host-` OAuth state cookie, session-bound account linking and HSTS `includeSubDomains` (F011); CI on the deployed branch with security, integration, type-drift and audit gates (F012); unsafe rollback scripts marked and the broken 0022 restore removed (F013); account-keyed rate limits without the SMS double charge (F015); active download types served as `application/octet-stream` with a hashed ETag (F017); alias-host redirect, no production runner `workers.dev` URL and stricter deploy gates (F018); fixed-class failure logs (F019); a placeholder `ADMIN_EMAIL` is never the operator (F020, residual accepted); `patches/` shipped in the release (F021); local gate evidence (F022); module labs locked on the server (F023). F009 is accepted rather than changed (D-15).
- Owner decisions D-14–D-18 in the [decision log](docs/decision-log.md): browser-checked exercise XP is kept, not described as verified mastery (D-14); 100,000 PBKDF2 rounds accepted pending a hosted probe (D-15); coding practice requires sign-in (D-16); HSTS `includeSubDomains` (D-17); hourly maintenance applies the −5 XP/day non-meaningful name penalty (D-18).
- Phase 0 CI: `.github/workflows/ci.yml` runs `test:coverage:check` in place of plain `pnpm test`, adds `test:worker`, and adds a `secrets` job with a blocking current-tree scan and a reporting (non-blocking) full-history scan. It also runs weekly (Mondays 03:17 UTC) and on manual dispatch, with per-ref concurrency and job timeouts. pnpm comes from `package.json#packageManager`.
- Phase 0 fixes: timer XP accepts only the `cheatsheet` and `docs` timers and a whole number of seconds from 0 to 3,600, in both the action and the award path; before, any timer key earned its own once-per-user award. Tests that write local objects use a per-test temporary `STORAGE_DIR`.
- Study-timer durations live in one place, `src/lib/xp/study-time.ts`: lesson, cheat-sheet and docs timers, their labels, lesson XP and the server's timer-XP check all read it. `NEXT_PUBLIC_STUDY_TIMER_MAX_SECONDS` sets the testing cap (empty keeps today's 180 seconds; `0` restores the full 90%-of-lesson, 5-minute and 10-minute targets). The docs page's "Cheat Sheet Study (5 min)" label now shows the real requirement.
- Phase 0 governance and docs: [agent log](docs/AGENT_LOG.md), [contributing guide](.github/CONTRIBUTING.md), [security policy](.github/SECURITY.md), a pull request template, `CODEOWNERS` and a GitHub Actions-only Dependabot configuration. Documentation drift fixed: pnpm version, migrations through 0027, CI and monitor claims, and feedback limits.
- Phase 1 design system: [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) (tokens, UI kit props, effects catalog, safe-change procedure) and a local screenshot check, `pnpm test:visual:update` / `pnpm test:visual`, covering every route in both themes at desktop and phone size. `globals.css` shrank from 1,714 to about 1,430 lines by removing unused classes and keyframes, the overridden first `.hover-lift`, `.terminal-cursor` and `cursor-blink`, and the unused `.cm-s-MahadiLabs` editor theme alias; no page should look different. Removed unused components: `animated-counter`, `page-loading` and 11 shadcn primitives. `pnpm test:e2e`, `test:a11y` and `test:visual` now start their test server on Windows.
- Phase 1 architecture: SQL in Server Actions moved into the domain modules (`setForceNameChange`, `insertFileReport`, `moderateReportedFile`, `liftFileQuarantine`, `isLessonCompleted`) with unchanged statements.
- Phase 2 security: the operator (`ADMIN_EMAIL`) session lasts at most 8 hours and ends after 30 idle minutes. Wrong security-question answers add up and each one past the fifth doubles the lock, up to 30 days; the operator account cannot use security questions. The font-size action stores only bounded, clamped per-page values under a new `preferences` rate budget, and the theme action stores only `light` or `dark`.
- Phase 2 dependencies: Next 16.3.6 and other patch/minor upgrades (see [agent log](docs/AGENT_LOG.md)); `@types/marked` removed. TypeScript 7 and ESLint 10 stay held by their plugin peer ranges.
- `@shadcn/lint` with `no-unknown-classes` and `require-static-classes` enabled; the four styling rules stay off (thousands of hits that would change the look). `tw-animate-css` restores the open/close animations of menus, popovers, dialogs and toasts, whose classes produced no CSS.
- The +10 XP toast for the first Google sign-in or for linking Google to an existing account now appears (the award itself was already once per account).
- Cloudflare Web Analytics loads only through a nonce-bearing tag when `CF_WEB_ANALYTICS_TOKEN` is set; the edge-injected beacon was always blocked by the CSP. Turn off automatic injection in the dashboard.
- `@types/node` 24 to match the Node 24 runtime.
- Phase 3: `.github/workflows/monitor.yml` probes readiness every two hours and emails the owner through a failed run (needs the `HEALTH_CHECK_TOKEN` repository secret); readiness reports 25+ server errors in 15 minutes as degraded. CI runs the critical browser journeys (`pnpm test:e2e:critical`) on pull requests.
- Phase 4 accessibility: light-mode text colors darkened just enough to pass WCAG AA 4.5:1 (primary `#0891b2`→`#0b6a83`, muted, green, amber, rose), so axe finds no contrast failures on 33 routes in either theme; dark mode is unchanged apart from one code-token purple. Keyboard focus shows a 2px outline on every control, text field and the code editor, and component `outline-none` classes can no longer hide it. About 290 pixel font sizes became a rem type scale (`text-3xs` 10px, `text-2xs` 11px, `text-code` 13px, `text-md` 15px), so small text now follows the A−/A+ setting; 9px labels became 10px. The header spacer, admin sidebar and lesson toolbar stay aligned under the header at every font size. Dashboard, quizzes, practice, lessons and admin files no longer scroll sideways on a phone.

Apply **0026** and **0027** in order before running this code; 0026 cannot be undone. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); hosted gates remain open in [DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md).

## [1.9.0] - 2026-09-14

- Scroll-safe viewport centering for sparse pages without clipping on short displays or high zoom; high-fidelity loading skeletons matching real screens.
- Study timers gated strictly to authenticated learners; floating controls clear mobile gesture bars with 44px touch targets.
- Server D1 and CPU optimization: memoized font preferences, throttled activity updates, client-side Python execution preserved.

See [V1_9_0_UPDATE.md](docs/archive/V1_9_0_UPDATE.md). No migration, dependency, secret, runner-protocol or data-contract change. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.8.0] - 2026-09-13

- Persistent multi-device sessions with active session management and sign-out controls.
- Admin name moderation with urgent learner alerts and direct name assignment.
- Balanced study times, calibrated quiz timers, full feedback screenshots and consistent timestamps.

No migration, dependency, secret, runner-protocol or data-contract change. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.6] - 2026-09-12

- Extend the design kit so every button resolves to a named variant and size: `primary`, `secondary`, `outline`, `ghost`, `warn`, `danger` and `danger-outline`, plus `xs` through `lg` and `icon`/`icon-sm`/`icon-lg`. Icon-only controls gain a 44px minimum hit area on coarse pointers.
- Own the dark input, dialog and terminal surfaces through `--input-bg`, `--panel-bg` and `--terminal-bg` tokens instead of repeated `#080812`/`#0d0d18`/`#07070f` literals, and replace one-off emerald/amber/rose/red utilities with the shared `good`/`warn`/`bad` tokens across admin, account, privacy, terms, docs, notifications and playground surfaces.
- Make dialogs fit short viewports: `DialogContent` now caps its height and scrolls internally, keeps a full-size labelled close control, and the feedback image preview opens at its intended `sm:max-w-4xl`.
- Guard both confirmation modals against dismissal while an action is pending, and replace the last native `confirm()` in admin notification deletion with the shared modal.
- Responsive fixes for phones and tablets: the admin mobile drawer locks body scroll and keeps its nav scrollable, the course module meta wraps instead of colliding, the primary nav collapses to icon-only at tablet width, search is reachable from the mobile drawer, text inputs use a 16px mobile size (no iOS focus zoom), long notification/feedback text wraps, and admin learner pagination wraps.
- Route hand-rolled notifications CTAs through `ButtonLink`, add missing `aria-label`s, and tokenize the leaderboard visibility toggle.

See [V1_7_6_UPDATE.md](docs/archive/V1_7_6_UPDATE.md). This is a UI/theming patch: no migration, dependency, secret, runner-protocol or data-contract change. Executed checks are recorded in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); unmeasured browser/assistive-technology acceptance remains an operator gate.

## [1.7.5] - 2026-09-08

- Batch Python stdout/stderr transport with bounded UTF-8 messages; flush before prompts and final results so print-heavy programs do not exhaust the streaming message budget prematurely.
- Pace screen output updates across Playground, lesson and exercise editors; flush on input, Stop and completion, and discard stale scheduled updates when a run is replaced or an editor unmounts.
- Retain previous output and stable controls in shared code cards. Release exercise Run after execution while progress saves separately; cancelled checks never become practice submissions.
- Stop practice saves from revalidating the active page. Refresh dirty progress on subsequent navigation or Back/Forward, with bounded same-tab metadata and stale-response guards.
- Bound CodeMirror rendering for long snippets and clear error highlights by line identity rather than walking the document.

See [V1_7_5_UPDATE.md](docs/archive/V1_7_5_UPDATE.md). Rebuild/restart or deploy both runner and app; the emitted runner now includes `output-buffer.mjs`. No new migration, dependency, secret, or Python engine change. Preserve outstanding migration 0017 and earlier security fixes. Node output-message measurements and unexecuted browser acceptance are distinguished in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.4] - 2026-09-08

- Restore distinct cyan answer selection, green/red finalized review, chosen/correct-answer labels and play/retry icons. Server-issued questions and server-only scoring remain authoritative.
- Show the actual XP added by each committed attempt. Migration 0017 records the best-score improvement and first-perfect bonus atomically; safe retries return the original receipt, repeat/lower results add no duplicate XP, and historical unrecorded awards remain unavailable.
- Keep previous terminal output visible while a Run starts, prevent prompt focus from scrolling the page, and retain output/help layout through input transitions. Editor autosave no longer requests active-page revalidation; run accounting retains its existing non-refreshing behavior. Toolbar controls wrap and terminal streaming respects a learner who scrolls up.
- Serialize/coalesce editor saves, protect a switched document from delayed responses, and refresh dirty same-tab Drive data only when Drive is active, including a cached Back/Forward return.
- Move the administrator collapse/expand control below its header, inside the sidebar and clear of the site navigation; improve keyboard state and mobile drawer focus behavior.

See [V1_7_4_UPDATE.md](docs/archive/V1_7_4_UPDATE.md). Apply **0017_quiz_xp_awards.sql before the app**, preserve configuration/database/uploads, restart both components and hard-refresh clients. No administrator reseeding is required. Protocol v3, the pinned Python/WebAssembly engine and existing execution/storage/security limits are retained. Browser visual execution remains an operator verification gate; current executed evidence is in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.3] - 2026-09-08

- Continue the same Python execution across live input prompts after an actual suspend/resume capability probe. Freeze source for that Run; do not replay previous statements or answers.
- Provide an explicit **Supply input before running** mode for batch stdin. Unsupported live input does not automatically restart the program.
- Keep Finished/Waiting status stable while preparing a fresh interpreter quietly for the next independent Run. Stop remains available while awaiting input.
- Enforce five seconds of active elapsed execution, 120 seconds per input wait and a 300-second absolute run lifetime using outside-thread watchdogs and waiting responsiveness checks.
- Preserve an already running/waiting program across a brief hidden-tab interval within its deadlines; do not initialize Python on a hidden page. Final unmount/pagehide still stop execution and reset activation.
- Record an authenticated playground run once on actual execution start, with no extra activity writes for input answers. Preserve all 56 upload types, no Python downloads before first Run and the pinned extensionless standard-library resource.

See [V1_7_3_UPDATE.md](docs/archive/V1_7_3_UPDATE.md). Deploy/restart both components with protocol `pylabs-python-v3` and hard-refresh clients. No new migration, dependency version or environment variable is required; migration 0016 remains necessary. Existing admin accounts do not need reseeding. Actual checks belong in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); no unmeasured browser compatibility or numerical speedup is claimed.

## [1.7.2] - 2026-09-08

- Wait for an explicit valid Run before creating the runner or fetching Python assets. Reset activation after the final editor unmount and on pagehide, including back/forward-cache returns.
- Keep clean interpreter preparation after Run for subsequent executions; preserve fresh-worker isolation, bounded streamed output and independent watchdogs.
- Serve the unchanged pinned standard library through `/pyodide/v314.0.5/stdlib`, mapped internally with inline disposition and no redirect or download filename. This reduces the obvious ZIP-download trigger but does not guarantee every download manager's behavior.
- Check or install pinned assets before `runner:dev` starts, and provide actionable startup-error guidance.
- Preserve all 56 upload formats and v1.7.1 D1 improvements. No new migration, secret, dependency version or protocol version; migration 0016 remains required.

See [V1_7_2_UPDATE.md](docs/archive/V1_7_2_UPDATE.md). Restart/deploy both app and runner, with the runner first, and hard-reload old tabs. Current executed checks and blocked browser validation are recorded separately from historical evidence in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md).

## [1.7.1] - 2026-09-08

- Prepare one fresh isolated Python interpreter before Run; consume it once, stream bounded output and dispose it after execution. Stop, hidden pages and editor unmount release resources.
- Keep the trusted runner coordinator available across runs, with versioned session/capability/run checks. Deploy app and runner protocol v2 together; refresh old clients.
- Add migration 0016 for an atomic playground run counter and partial indexes on verified results and unfinished assessment expiry.
- Bound notification preview candidate merging and receipt queries while retaining the exact unread count.
- Preserve all 56 requested upload extensions and loopback development support.
- Include reproducible native local D1 row-read measurements and browser startup samples. These do not establish hosted daily quota usage or 10,000-user capacity.

See [V1_7_1_UPDATE.md](docs/archive/V1_7_1_UPDATE.md), [D1_READ_QUOTA_STATUS.md](docs/D1_READ_QUOTA_STATUS.md) and [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md). Apply migration 0016 after the existing migrations; no existing migration is edited.

## [1.7.0] - 2026-09-07

### Added

- P2 performance indexes and summary migrations 0014/0015, domain-owned queries, bounded daily aggregation/leaderboard jobs and catch-up for missed closed UTC days.
- Request-scoped native D1 Sessions for eligible display reads, primary write/authorization barriers and safe request correlation.
- Public content-addressed curriculum metadata, ETag handling and narrowly scoped operator cache purge.
- Coverage gates, real HTTP/OpenAPI and Server Action catalogs, accessibility/keyboard scans, production/build SBOM validation and pinned source/history secret detection.
- Learner self-service erasure with recent authentication, explicit confirmation and atomic current-session revalidation, plus an optional configured privacy contact.
- Incident, rollback, retention, dependency, accessibility and operational runbooks.

### Changed

- Enable the supported React Compiler configuration, stream actual server dashboard sections and restrict Tailwind scanning to application source.
- Keep authenticated HTML, files, mutations and errors private/no-store; only public projected metadata/static assets receive public caching.
- Preserve all P0/P1 scoring, isolation, revocation and durable storage invariants. Per-account summaries and cached identities disappear with account erasure.
- Update the user guide to the actual XP, certificate, sharing, storage and practice contracts.

### Verification and deployment

- Recorded results and their scope are in [TESTING_EVIDENCE.md](docs/TESTING_EVIDENCE.md); measured comparisons are in [PERFORMANCE_IMPROVEMENTS.md](docs/PERFORMANCE_IMPROVEMENTS.md). A command or test definition is not evidence that a hosted gate ran.
- Apply 0014 then 0015 after unchanged 0001–0013. Existing migration numbers are not recycled. Read [DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md) before deployment.
- Current-source packaging excludes runtime state and Git history. The inspected existing history contains three historical credential-fallback findings; they are not suppressed or proof of current live credential validity. Rotate any affected credentials and resolve retained history before importing it into a protected deployment repository.
- No claim of 10,000-learner capacity, WCAG certification, legal compliance, provider rotation or installed external alerts follows from this release.

---

## [1.6.0] - 2026-09-07

### Added

- Server-owned quiz attempts and scoring, immutable certificate issuance/verification, and self-reported coding practice without assessment XP.
- Independent runner origin with disposable Pyodide workers, validated messages, Stop and external execution deadlines.
- Distributed authentication/recovery/SMS budgets, versioned runtime-validated password hashing, atomic proof consumption and session revocation.
- Durable storage reservations, immutable operation ledger, overwrite versions, physical-deletion reconciliation and quarantine.
- CSP/security headers, bounded diagnostics/retention, privacy erasure, native Worker/CI gates and clean source packaging.

### Compatibility

Historical client-scored results cannot qualify for verified XP/certificates; old sessions/proofs are revoked by the security migration. Storage baseline reconciliation and live credential/provider configuration remain operator responsibilities. This entry describes the prior implementation, not a rerun of its tests in v1.7.

---

> Entries below describe historical pre-hardening behavior. Their statements about browser-earned XP, privacy telemetry, public credentials, availability or compliance do not describe the current implementation. Current contracts are in [API_REFERENCE.md](docs/API_REFERENCE.md), the privacy/terms pages and the v1.9 release records.

## [1.5.0] - 2026-09-07

### Added
- **Instant Quiz Completion XP Feedback**: Quizzes and exams display total XP earned on the completion celebration card (e.g. `+25 XP`, `+50 XP`) alongside score and accuracy metrics.
- **Exam Answer Key Defense Gate**: Unauthenticated users attempting to view solutions or explanations on exams are safely blocked with an authentication defense modal.
- **Anonymous Feedback Telemetry**: Client IP (via Cloudflare headers), browser user agent, screen resolution, and OS metadata are captured on feedback submissions to accelerate issue diagnosis.

### Changed
- **Sticky Top Navigation (`Nav`)**: Pinned header with blurred translucent backdrop (`sticky top-0 z-40 backdrop-blur-md`) for persistent navigation across long pages.
- **Unified Profile Navigation Menu**: Harmonized all 6 menu item icons and text styling (`Dashboard`, `Certificates`, `Achievements`, `Account Settings`, `Administration`, `Sign out`) with uniform muted icons (`text-muted-fg shrink-0`) and unified contrast hierarchy maintenance.
- **Elevated Dark Mode Contrast**: Increased contrast on header search input wells, borders, and placeholders so inputs are crisp and readable without eye strain.
- **Refined Light Mode Aesthetics**: Preserved vivid cyan identity (`#0891b2`) with sharp text contrast ratios satisfying WCAG AA requirements.
- **Non-Intrusive Floating Feedback Trigger**: Automatically fades after 3 seconds of user interaction, with immediate hover restoration.

### Fixed
- Fixed Python set operation syntax in course content from assignment `colors = {'green'}` to in-place union `colors |= {'green'}`.
- Fixed interactive coding exercise test runner where correct solutions were failing string equality checks due to trailing whitespace.
- Fixed whitespace visibility in code editor and diff viewer by tuning background tone contrasts.
- Fixed color discrepancy in user dropdown menu where Dashboard and Certificate links had mismatched icon hues.

---

## [1.4.0] - 2026-09-06

### Added
- **Universal Course Certificate System (`/certificate`)**: Official verified certificate issuance featuring unique credential IDs, completion metrics, print/PDF export, and dedicated platform discovery links.
- **Interactive Drive File Sharing (`/files`)**: Modal dialog supporting instant learner sharing by 5–12 character `@username` or numeric user ID with real-time collaborator management and permission revocation.
- **Shared With You Drive Table**: Dedicated workspace segmenting personal uploads from files shared by others, complete with owner attribution, direct downloads, and one-click loading into the WebAssembly Playground.
- **Practice Exercise Solution Warning Modal**: Confirmation guard protecting learners by warning of 0 XP forfeiture before revealing official reference solutions.
- **In-App Notification Detail Dialog**: Modal inspection inside the navigation bell allowing complete message reading without leaving active learning workflows.
- **Strict 5–12 Character Username Standard**: Enforced lowercase alphanumeric handles across registration, account management, file sharing, and administrative controls.
- **Zero-Latency Navigation Progress Bar**: Viewport-spanning top progress indicator providing instant visual feedback upon internal route transitions.
- **Layout-Accurate Skeleton Loaders**: Dedicated skeleton screens mirroring the exact visual layout of `/files`, `/review`, `/dashboard`, and `/admin`.
- **Dynamic Search Typewriter**: Header search bar rotating through key Python syntax patterns and built-in functions.
- **Interactive Feedback Modal**: Dialog supporting learner bug reports and optional screenshot attachments.

### Changed
- **Profile Settings Layout (`/account`)**: Reorganized into a clean, balanced two-column architecture (Left: Edit Profile, Change Password, Account Identity, Session Security; Right: Account Recovery "Ways Back In").
- **Daily Target Form Removal**: Removed duplicate Daily Learning Target form from `/account` to eliminate redundancy with `/dashboard`.
- **Button Corner Radius Standardization**: Unified navigation hover button borders to `rounded-md` (6px), harmonizing with primary action buttons and the "Start free" button.
- **Auth Form Ergonomics**: Relocated Google OAuth button to the bottom of registration and sign-in cards, emphasizing platform-native username/password credentials.
- **Drive Storage Layout**: Optimized to a 45% quota card / 55% upload card split with a standard-height, full-surface clickable dropzone.
- **Session Activity Throttling**: Throttled `touchUser` activity writes to Cloudflare D1 to at most once per 5 minutes per active learner.
- **Footer Clean-up**: Removed certificate link from the global footer to keep site utility navigation streamlined.

### Fixed
- Ensured consistent hover zoom and active states across all primary desktop navigation items.
- Fixed notification "View" action to focus strictly on modal inspection instead of triggering unwanted page navigation.
- Preserved exercise completion status and editor buffer state when toggling reference solutions.
- Fixed upload dropzone hit boundary for reliable system file dialog invocation across all viewports.
- Synchronized cross-tab notification read state and unread badge counters.
- Enforced attachment disposition on user-uploaded files to protect against stored XSS vulnerabilities.

---

## [1.3.0] - 2026-09-03

### Added
- **Platform Documentation Portal (`/docs`)**: Comprehensive interactive user guide covering curriculum structure, playground usage, cloud storage, keyboard shortcuts, and FAQs.
- **Legal Compliance Pages**: Official Privacy Policy (`/privacy`) and Terms of Service (`/terms`) detailing data rights and security practices.
- **Playground Cloud File Saving**: Ability to save and autosave browser scripts directly into personal PyLabs Drive storage.
- **Duplicate File Resolution**: Intelligent filename conflict resolution offering overwrite and auto-increment (`main (1).py`) options.
- **Universal Username Styling**: High-contrast, standardized `@username` rendering across all platform surfaces.
- **Full-Page Notification Center (`/notifications`)**: Dedicated feed with tab filtering (All, Updates, Feedback, Alerts) and URL-hash auto-scroll.

### Changed
- Equalized Python playground title bar heights and optimized default editor-terminal split ratio.
- Streamlined notification popover header and eliminated compact text truncation.
- Enhanced navigation drawer and footer with direct links to documentation, privacy, and terms.
- Database query optimization and edge session caching maintenance.

### Fixed
- Ensured public leaderboard rankings exclusively feature active accounts with earned XP.
- Fixed notification item action layout on compact mobile viewports.
- Enhanced general stability and edge runtime security.

---

## [1.2.0] - 2026-09-02

### Added
- **In-App Notification Center**: Header bell with live unread count badge and popover message feed.
- **Release Logs Portal (`/logs`)**: Dedicated version history detailing features, improvements, and fixes with automatic broadcast notifications for major and minor releases.
- **Feedback Resolution Alerts**: In-app notifications alerting learners when submitted feedback or issues receive administrative responses.
- **Localized Date & Time Formatting**: Automatic browser-local date/time display (GMT+6) across learning dashboards and feeds.
- **Custom Learner User ID Creation**: Dedicated support for personalized learner handles.

### Changed
- Streamlined footer height and improved responsive collapse behavior.
- Enhanced page rendering performance with zero cumulative layout shifts.
- Edge routing and connection pooling maintenance.

### Fixed
- Fixed date display consistency across user profiles and learning dashboards.
- Resolved script loading conflicts with browser extensions and ad blockers.
- Security updates and stability bug fixes.

---

## [1.1.0] - 2026-09-02

### Added
- **Real-Time Username Availability**: Instant validation feedback during registration.
- **Enhanced Account Recovery**: Multi-method recovery supporting verified SMS OTP and private security questions.

### Changed
- Improved form responsiveness and real-time input guidance.
- Faster file access and storage response times.
- Worker runtime security and schema validation maintenance.

### Fixed
- Resolved user ID account registration edge cases.
- Enhanced input validation and sanitization for custom user handles.

---

## [1.0.0] - 2026-09-01

### Added
- **Curriculum Engine**: 6 core modules with 29 comprehensive lessons spanning beginner syntax to object-oriented programming.
- **Interactive Quiz System**: 290 categorized quiz questions with instant feedback and reference citations.
- **Coding Practice Suite**: 53 hands-on Python coding exercises with browser-based automated grading.
- **WebAssembly Python Runner**: Zero-install, in-browser Pyodide (CPython 3.14) execution sandbox.
- **Learner Achievement System**: Gamified XP tracking, daily streaks, level progression, and 16 unlockable badges.
- **Dual Runtime Architecture**: Cloudflare Workers (`workerd`) with D1 and R2 bindings for production, with Node.js and SQLite for local development.
