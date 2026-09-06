# Changelog

All notable changes to the **PyLabs** platform are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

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
