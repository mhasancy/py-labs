> Historical snapshot of platform versions v1.0–v1.9.0, last updated for v1.9.0 (2026-09-14). Preserved for context only. It does not cover the 2026-09-24 audit remediation, migrations 0026–0027 or later work, and its measurements are not current acceptance evidence. Use the [changelog](../CHANGELOG.md), [testing evidence](TESTING_EVIDENCE.md) and [deployment checklist](DEPLOYMENT_CHECKLIST.md).

# PyLabs — Internal Version History & Platform Log (v1.0 – v1.9)

> **Internal Operator Documentation Only**
> This log records platform milestones, architectural evolutions, and functional versions from initial release to present. It is kept internal and not published to end-user changelogs. The footer displays the current active release `v1.9`.

---

## [v1.9.0] — 2026-09-14
### Focus: Server Optimization, Scroll-Safe Viewport Centering, High-Fidelity Skeletons & Device Accessibility
- **Server D1 Database & CPU Optimization**:
  - Comprehensive D1 row-read audit confirmed 99.993% scan reduction on leaderboard queries (15 rows read vs legacy 225,403 rows) via materialized `user_learning_stats` summaries.
  - Request-scoped React `cache()` memoization applied to `getAccountFontPreferences`, eliminating redundant D1 lookups in SSR layout passes.
  - Zero server CPU coding execution preserved: all learner Python scripts run client-side in WebAssembly Web Workers (Pyodide) on an isolated runner origin.
  - Active learner activity updates (`touchUser`) conditionally throttled to at most once per 300,000ms (5 minutes) to avoid database write storms during active browsing.
- **Scroll-Safe Viewport Centering for Sparse Pages & Modals**:
  - Implemented `.page-center` layout engine with `min-height: 100%` and `margin: auto` children across all sparse routes (`/signin`, `/signup`, `/forgot`, `/not-found`, `/error`, `/global-error`, `/certificate/verify`).
  - Guarantees true mathematical vertical and horizontal centering on large/ultrawide displays, while collapsing margins on short displays and high zoom levels (125%–150%) to prevent top clipping and preserve full page scrollability.
  - Eliminated invalid nested `<main>` element on `/not-found` page to ensure semantic HTML compliance.
- **Guest Lesson & Study Timer Boundary**:
  - Unauthenticated visitors browsing lessons, documentation, and cheatsheets no longer see active study countdowns, floating bottom pills (`ActiveTimerBar`), or background session checks.
  - `useXpTimer` hook enhanced with `enabled: boolean`, immediately dispatching `clearActiveTimerBar` and disabling interval registrations when unauthenticated.
- **High-Fidelity Skeleton Reload Engine**:
  - Rebuilt `/admin/learners` skeleton to accurately match the real "Learner Directory" UI: title, count badge pill, search input, filter pills, and 11-column table structure.
  - Added dedicated high-fidelity loading skeletons for `/leaderboard`, `/course`, `/quizzes`, `/practice`, `/cheatsheets`, `/notifications`, and `/account`, eliminating visual layout shifts (CLS = 0) during route transitions.
- **Device Accessibility & Touch Usability**:
  - Integrated `env(safe-area-inset-bottom)` across floating UI elements (`ActiveTimerBar`, `FeedbackButton`, `FontSizeControl`) to clear native gesture home bars on iOS and Android devices.
  - Enforced 44×44px touch targets across all steppers, buttons, and navigation pills.
  - Verified responsive table horizontal scroll wrappers (`overflow-x: auto`) for multi-column data views on mobile viewports.

---

## [v1.8.0] — 2026-09-13
### Focus: Learner Retention, Multi-Session Security & Administrative Moderation
- **Session Persistence & Multi-Device Control**:
  - Implemented persistent 10-year session tokens so learners remain logged in across tab closures and inactivity.
  - Added "Active Sessions" dashboard with 1-click "Sign out of all other sessions" to allow learners to secure their accounts on demand.
  - Clear explanations and direct action links if concurrent-device or timer issues occur.
- **Name Moderation & Urgent Flashing Alerts**:
  - Enhanced admin name moderation modal with two distinct options: (1) Issue urgent warning flag requiring learner to fix their name, or (2) Admin directly assigns verified First and Last Name.
  - Implemented prominent, eye-catching flashing banner alert (`animate-pulse` with animated beacon) displayed to flagged learners across all pages until resolved.
  - Fixed admin learner directory badge to display true total learner count accurately.
- **Curriculum & Timer Optimization**:
  - Reduced Docs Study requirement to 10 minutes.
  - Balanced lesson study times across all 29 curriculum modules based on empirical hardness analysis.
  - Quiz timer calibrated to 30 seconds per question.
- **Feedback & Visuals**:
  - Restored full feedback screenshot support across all image encodings and formats with modal zoom.
  - Synchronized server and client-side timestamp formatting identically (`Sep 13, 2026, 10:38 PM`).
  - Isolated floating UI elements (font size controls, feedback buttons) from page zoom scaling.

---

## [v1.7.6] — 2026-09-12
### Focus: Touch-Ready Interface & Unified Theme Tokens
- Unified button variants (`primary`, `secondary`, `outline`, `ghost`, `warning`, `danger`) into a standardized design system.
- Standardized tap targets (minimum 44px) for mobile and tablet touch usability.
- Mobile drawer navigation locks body scrolling and preserves drawer accessibility.
- Dialog scrolling isolated to viewport so action buttons remain reachable on short mobile screens.
- Replaced native browser confirmation alerts with styled, accessible modal dialogs.

---

## [v1.7.0 – v1.7.5] — 2026-09-08
### Focus: Isolated Python Runner, Live Stdin & Output Streaming
- Sandboxed Python runner executed in isolated module worker within sandboxed iframe.
- Implemented JSPI (JavaScript Promise Integration) for continuous interactive Python `input()` without restarting execution.
- Bounded batch output dispatch at animation-frame cadence to ensure fluid terminal performance without DOM freezing.
- Decoupled exercise grading from background progress persistence.
- Verified answer review with semantic highlights and immutable quiz XP snapshots.

---

## [v1.6.0] — 2026-09-07
### Focus: P2 Database Performance, Replicas & Summary Leases
- Added performance indexes (`0014_performance_indexes.sql`) and rollup summary tables (`0015_summary_tables.sql`).
- Distributed transactional leases for background daily and hourly learner XP aggregation.
- D1 read-replication integration with request-scoped session isolation (`AsyncLocalStorage`).
- Atomic one-time assessment finalization with strict statement budgets.

---

## [v1.5.0] — 2026-09-01
### Focus: Cloudflare Edge Hardening & OpenNext Migration
- Migrated production deployment to OpenNext on Cloudflare Workers with native D1, R2, and Assets bindings.
- Security audit remediation: upgraded password hashing to PBKDF2 600,000 iterations with credential CAS.
- Enforced strict edge rate limiting, CF-Connecting-IP attribution, and tamper-proof session tokens.
- Storage budget enforcement (10 MiB per file, 100 MiB per user, 9.8 GB global safety cap).

---

## [v1.4.0] — 2026-08-20
### Focus: Account Security, Recovery & Multi-Channel Auth
- Added SMS-based phone verification and password recovery.
- Implemented dual security questions with normalized answers.
- Google OAuth integration with explicit account linking and state validation.
- Secure session revocation upon password or credential modification.

---

## [v1.3.0] — 2026-08-05
### Focus: Assessment Engine & Cryptographic Certificates
- Built comprehensive final examination module with 80% passing threshold.
- Immutable digital certificate generation with unique SHA-256 verification hashes.
- Public certificate validation directory with minimal disclosure.

---

## [v1.2.0] — 2026-07-15
### Focus: Gamification, Streaks & XP System
- Canonical learning XP tracker and leaderboard with rank lookups.
- Daily learning streaks with timezone-aware midnight boundaries.
- Milestone achievements (exploration badges, security verification bonuses).

---

## [v1.1.0] — 2026-07-01
### Focus: Cloudflare R2 Cloud Storage & PyLabs Drive
- PyLabs Drive: cloud workspace allowing learners to save, autosave, and open Python scripts.
- Quota reservations, versioning, and secure attachment downloads.
- Admin file management with quarantine and abuse reporting.

---

## [v1.0.0] — 2026-06-15
### Focus: Initial PyLabs Platform Launch
- Interactive Python curriculum covering introductory to intermediate programming concepts.
- In-browser CodeMirror editor with client-side Pyodide execution.
- Basic user registration, lesson progress tracking, and foundational quiz assessments.
