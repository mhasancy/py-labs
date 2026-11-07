# PyLabs v1.9.0 — Complete System Design

**PyLabs** is a hardened, self-paced Python course platform with server-scored quizzes and exams, browser-run coding practice, a Python playground, private file storage (Drive), and an administrator console.

| Attribute | Value |
|---|---|
| Version | 1.9.0 |
| Primary runtime | Next.js 16 App Router on Cloudflare Workers (OpenNext adapter) |
| Database | Native D1 (SQLite) binding; local `better-sqlite3` for dev/tests |
| Object storage | Native R2 (BUCKET) binding |
| Static assets | Native ASSETS binding |
| Python execution | Separate Worker origin running pinned Pyodide in a sandboxed iframe |
| Package manager | pnpm 12.8.1 (lockfile-pinned) |
| Node engine | >=24.0.0 |

The release carries P0/P1 security fixes, P2 operations/performance work, v1.9.0 accessibility and multi-device changes, and remediation of the 2026-09-24 production-readiness audit. Schema migrations extend through **0027_xp_ledger_completeness.sql**.

---

## 1. Overview

PyLabs is a course platform where learners progress through modules of lessons with worked examples, lesson quizzes, module exams, and a final exam. The server issues and scores every assessment; client scores are rejected. Certified learners (80%+ on the verified final) receive certificates with a public verification page.

Core features:
- **Course:** modules, lessons, worked examples, quizzes, exams (`/courses`, `/course/[courseId]`, `/lesson/[id]`, `/quiz/[lessonId]`, `/exam/module/[id]`, `/exam/final`)
- **Certificates:** verified final exam at 80%+, public verification page (`/certificate`, `/certificate/verify/[id]`)
- **Lab (coding practice):** lesson exercises, module Labs, Lab hub (`/lab`, `/lab/module/[moduleId]`) — sign-in required; XP is practice, not verified mastery
- **Playground** (`/playground`): open to guests, programs run in a fresh interpreter per Run with live `input()` where supported
- **Study tools:** spaced review (`/review`), flashcards, reference library, cheat sheets, notes, bookmarks, search, user guide (`/docs`)
- **Progress:** dashboard, XP history (`/xp`), achievements, leaderboard, notifications, per-page text size saved to account
- **Drive** (`/files`): private file storage in R2 (10 MiB/file, 100 MiB/user, 56 extensions)
- **Accounts:** username/password, optional Google sign-in, SMS recovery, admin-assisted recovery, per-device sessions, self-service erasure (`/account`)
- **Feedback:** message with optional JPEG screenshot, retained 30 days
- **Administration** (`/admin`): `ADMIN_EMAIL` only; learners, feedback, files/safety reports, notifications, recovery requests, activity log

---

## 2. Topology & Boundaries: Two Origins, Hard Boundary

PyLabs is split into **two separate deployments** that never share code, credentials, or bindings:

| Origin | Responsibility | Tech |
|---|---|---|
| **App** (`/`) | Course UI, auth, sessions, D1/R2, Server Actions, API routes, assessment scoring, admin console | Next.js 16 on Cloudflare Workers via `@opennextjs/cloudflare` |
| **Runner** (`/python-runner.html`) | Disposable Python execution in browser Workers | Separate Worker on an independent origin; pinned Pyodide assets; no D1/R2; no app credentials |

**Invariant:** Never import app server code into `runner/`. The runner only receives bounded code/stdin/run params over `postMessage` and returns output. It has no app bindings, auth routes, or credentials.

---

## 3. Application Layer (Next.js App Router)

### Directory surface

```
src/app/
├── actions/              # Server Actions (one module per domain)
│   ├── admin.ts
│   ├── auth.ts
│   ├── feedback.ts
│   ├── files.ts
│   ├── learn.ts
│   ├── notifications.ts
│   └── playground.ts
├── api/                  # HTTP route handlers (route.ts)
├── layout.tsx            # Root layout, theme-color meta, CSP nonce propagation
├── globals.css           # All design tokens + styling (single source of truth)
├── middleware.ts         # Edge middleware (Web-API-only, kept small)
├── not-found.tsx
├── global-error.tsx      # Renders without stylesheet (allowlisted literal)
└── pages/                # Server Components + Client Components ("use client")
```

### Key routes

| Route | Purpose |
|---|---|
| `/courses`, `/course/[courseId]` | Course picker; per-course module/lesson catalog with server-rendered progress bars |
| `/lesson/[id]` | Lesson view with worked examples, CodeMirror snippets, quizzes |
| `/quiz/[lessonId]`, `/exam/module/[id]`, `/exam/final` | Server-issued assessments |
| `/lab` | Lab hub (sign-in required); `/practice` redirects here |
| `/playground` | Guest-open Python playground |
| `/review` | Spaced-repetition review queue / flashcards |
| `/files` | Private file storage in R2 |
| `/account` | Sign-in, profile, sessions, self-service erasure |
| `/admin` | Administrator console (`ADMIN_EMAIL` only) |
| `/docs`, `/certificate`, `/certificate/verify/[id]` | Reference library, certificate issuance/verification |

### Server Actions vs HTTP Routes

PyLabs is **not REST-first**. It uses a hybrid:

| Mechanism | Role | Contract |
|---|---|---|
| **Server Actions** (`src/app/actions/`, `src/actions/quiz-submit.ts`) | Primary client↔server path for writes and most reads (forms, quiz submit, file uploads, account changes, admin) | Next.js internal action protocol (not stable REST URLs); Zod validation at boundary; calls domain query modules |
| **API Routes** (`src/app/api/<path>/route.ts`) | Public or cross-origin HTTP needs (curriculum metadata, health, OAuth callbacks) | Ten documented path templates; validated by `openapi.yaml` + Redocly |

Server Actions are explicitly **not** exposed as REST endpoints. External clients must use only the documented HTTP API.

### Middleware

`src/middleware.ts` is small and Web-API-only. It deliberately retains Edge middleware while the pinned OpenNext adapter treats Node Proxy as experimental. No competing `src/proxy.ts` is added.

---

## 4. Data Layer

### 4.1 Single Driver Boundary (`src/db/client.ts`)

One module touches the database directly. Two runtimes share it:

| Runtime | Driver | Connection |
|---|---|---|
| Cloudflare Workers (production) | D1 binding `env.DB` via `drizzle-orm/d1` | Lazy, per-binding cached Drizzle handle |
| Node (local dev, Vitest, seed, import) | `better-sqlite3` (native addon) | Dynamic import, cached on `globalThis` to survive HMR |

**Public API:**
- `getDb()` — primary handle for current request
- `getReadDb()` — replica-eligible read handle (falls back to primary outside request scope)
- `rawAll(query, ...params)` / `rawGet(query, ...params)` — primary raw SELECT
- `rawReadAll(...)` / `rawReadGet(...)` — replica-only raw SELECT (rejects non-SELECT)
- `rawRun(query, ...params)` — primary raw write, returns rows changed
- `runAtomic(build)` — atomic multi-statement writes (D1 `batch()` or local SQLite synchronous transaction; never holds a transaction across R2/network)
- `rawBatch(statements)` — atomic SQL batch; max 100 statements, each max 100 bound parameters
- `rowsWritten(result)` / `insertedRowId(result)` — normalize write metadata across drivers
- `withDatabaseSession(operation, bookmark?)` — request-scoped D1 session wrapper
- `isD1Active()` — true when active handle is Cloudflare D1

**Telemetry:** Sampled `database.query` events (5% default; all queries ≥250 ms and all failures logged). Logs contain duration, rows read/written, routing (`servedByPrimary`, `servedByRegion`) — never SQL text, bind values, or error messages.

### 4.2 Schema (`src/db/schema.ts`)

Drizzle schema is the single source; mirrored by SQL migrations. All user-owned tables use `ON DELETE CASCADE` to `users`.

#### Core tables

| Table | Purpose |
|---|---|
| `users` | id, email, username, name, passwordHash, role (learner/admin), active, phone, phoneVerifiedAt, dailyGoal, createdAt, forceNameChange |
| `sessions` | token (PK), userId, createdAt, expiresAt |
| `oauth_accounts` | provider + providerAccountId per user (multi-provider linking) |
| `recovery_codes` | hashed one-time SMS recovery codes, single-use, attempts burn |
| `phone_verification_codes` | hashed OTPs proving phone ownership before saving |
| `security_questions` | hashed answers to two learner-selected recovery questions |
| `security_recovery_limits` | per-account throttling for wrong security-question answers |
| `admin_recovery_requests` | human-assisted reset requests (pending/approved/rejected/used/expired) |
| `lesson_progress` | per user+lesson (unique): viewedAt, completed, completedAt |
| `exercise_attempts` | browser practice: passed, practiceOnly, practiceCompleted, reportedOutput, hintsUsed, code. **Immutable** (`BEFORE UPDATE` raises `practice_attempt_is_immutable`) |
| `quiz_attempts` | scope (lesson/module/final), targetId, verified, issuedAttemptId, xpEarned, score, total, seconds, answers |
| `learning_quiz_best` | best verified score per user+scope+target (P1 authority) |
| `user_learning_stats` | canonical XP authority; generated `xp = lessons*10 + quiz_points*5 + perfect*15`; `eligible = active AND included` |
| `user_learning_totals` | **view** over `user_learning_stats` + `user_practice_totals` — not a second mutable XP table |
| `user_xp_events` | ledger of XP changes (0027): amount, source, targetId, detail |
| `review_items` | spaced-repetition Leitner queue: box, dueAt, lapses, reviews, curriculumRevision |
| `issued_assessment_attempts` | server-issued immutable assessment snapshots (questionsJson never in client props) |
| `certificate_issuance` | immutable certificate records (verificationHash, recipientName, issuedAt) |
| `files` | userId, name, mimeType, size, storageKey, version, quarantined, kind |
| `file_shares` | fileId → recipient/shareKey (`admin` or `user:<id>`) |
| `notifications` | userId, title, message, link, type, version (unique), createdAt |
| `notification_reads` / `notification_dismissals` | per-user read/dismissal status |
| `notes` | one free-text note per user+lesson |
| `bookmarks` | user+kind+targetId (lesson/reference/cheatsheet) |
| `achievements` | user+code badge records |
| `user_font_preferences` | per-user A−/A+ font scale |

#### P2 Summary tables (migrations 0014/0015)

| Table | Purpose |
|---|---|
| `learning_exercise_summary` | one row per user+lesson: attempts, completions (trigger-maintained) |
| `user_practice_totals` | per user: completed_exercises count |
| `user_daily_activity` | per user+UTC day: lesson_views, lessons, exercises, practice_completions, quizzes, xp, files, new_users |
| `daily_activity_stats` | per date: active_users, new_users, completions, total_xp, files, lessons, quizzes, exercises |
| `leaderboard_cache` | rank (1–1000), userId, total_xp, updated_at — hourly snapshot, optional reporting only |
| `learning_target_analytics` | per kind/scope/target_id: attempts, completions, percentage_sum |
| `summary_job_leases` | name, holder, expires_at, completed_at — bounded job leases |

### 4.3 Migration Sequence (0001–0030)

Migrations are immutable once applied. No runtime DDL. New migrations use unique numeric sequence names; 0010/0011 are never reused.

| # | Migration | Purpose |
|---|---|---|
| 0001 | `initial_schema.sql` | Core tables (users, sessions, lesson_progress, exercise_attempts, quiz_attempts, activity, notes, bookmarks, review_items, achievements, files, file_shares, recovery_codes, phone_verification_codes, security_questions, security_recovery_limits, admin_recovery_requests, feedback, notifications, notification_reads, notification_dismissals) |
| 0002–0009 | Various | Admin recovery backfill, notification tables, leaderboard overrides, assessment integrity, auth security |
| 0010 | `storage_accounting.sql` | |
| 0011 | `database_scaling.sql` | `user_learning_stats`, `learning_quiz_best`, transactional triggers, `learning_rank` index, one-time backfill |
| 0012–0013 | `privacy_retention.sql`, `observability.sql` | |
| 0014 | `performance_indexes.sql` | activity_user_recent, users_created_recent, notification_reads_user_notification, file_shares_recipient_file, lesson_user_completion_time |
| 0015 | `summary_tables.sql` | Daily activity, practice summaries, leaderboard cache, job leases, target analytics, maintenance triggers |
| 0016 | `read_budget.sql` | `playground_runs` counter; verified-quiz and unfinished-assessment partial indexes |
| 0017 | `quiz_xp_awards.sql` | Records each finalized attempt's actual incremental `xp_earned` |
| 0018–0023 | Various | XP/timers, quiz indexes/rewards, font preferences, notification clearing, backup/reset progress, force name change |
| 0024 | `first_attempt_quiz_xp.sql` | Quiz XP to first-attempt receipts (+2 correct / −2 incorrect floored at 0, +10 first perfect; retakes earn nothing) |
| 0025 | `performance_indexes_2.sql` | Covering indexes for admin directory, leaderboard rank, file listings |
| 0026 | `drop_progress_backups.sql` | Irreversibly drops `backup_*` tables from 0022 |
| 0027 | `xp_ledger_completeness.sql` | `other_xp` column; `user_xp_events` ledger triggers for quiz/lesson completions |
| 0028 | `lesson_timer_off.sql` | Admin per-learner lesson timer switch (removed by 0029) |
| 0029 | `drop_study_timers.sql` | **Irreversible:** drops `user_timer_records` and `user_lesson_timer_off`; study timers removed |
| 0030 | `xp_ledger_and_seasons.sql` | Append-only `xp_ledger` (single XP writer), `user_season_course_xp` season boards; retires the lesson, quiz and event XP triggers |

Rollback scripts exist in `migrations/rollback/` for 0011 and 0015.

### 4.4 Domain Query Layer (`src/db/queries/`)

P2 refactor moved real SQL implementations into bounded-context domains:

| Domain file | Owns |
|---|---|
| `users.ts` | Identity, profile, role, daily goal, username/email lookup, placeholder-email exclusion |
| `auth.ts` | Recovery, provider-linking, atomic attempt counters |
| `sessions.ts` | Session CRUD, expiry, digest storage, credential CAS |
| `user-record.ts` | Minimal primary identity lookup (no circular imports) |
| `learning.ts` | Lessons, notes, bookmarks, activity, reviews, achievement sync |
| `analytics.ts` | Progress, canonical XP, indexed rank, display histories; uses P2 summaries |
| `files.ts` | Metadata, sharing, access, quota displays (no R2 inside DB transactions) |
| `notifications.ts` | Feed, receipt, publication ownership; deterministic same-timestamp ordering |
| `certificates.ts` | Issuance, verification, immutable records, SQL eligibility rechecks |
| `admin.ts` | Administrative projections, pagination, shared-file views, feedback |
| `shared.ts` | Small shared constants |
| `index.ts` | Export-only compatibility barrel |

Compatibility facades (`src/lib/queries.ts`, `src/db/queries.ts`, `src/lib/certificates.ts`) preserve old consumers. Internal code must import owning domains directly, not through the barrel (avoids cycles).

### 4.5 Primary vs Read-Session Split (D1 Replication)

`src/db/database-session.ts` implements D1 `withSession()` handles and bookmarks.

| Path | Handle | Reason |
|---|---|---|
| Session lookup, account status, recovery, admin checks | `getDb` / `rawGet` / `rawAll` | Always-primary |
| File ownership/shares, storage admission, certificate validity, leaderboard identity | Primary helpers | Security decisions need current authority |
| Mutations, conditional batches | `getDb` / `rawRun` / `rawBatch` / `runAtomic` | Primary execution |
| Learning/analytics display summaries | `getReadDb` / `rawReadAll` / `rawReadGet` | Replica-eligible display reads |
| Scripts without request scope | Primary helpers (read-helper fallback) | No global session ever |

**Consistency rules:**
- A completed primary write invalidates the read cursor; next display read starts with `first-primary`.
- No timer proves replica freshness (no five-second heuristic); bookmarks + primary barriers are the mechanism.
- Request-scoped only via `AsyncLocalStorage`; no global or cross-user session/bookmark.
- Public responses: no bookmark headers, no request identity, no D1 I/O.
- Private responses may return `X-D1-Bookmark`; client echoes it on the next private request.

### 4.6 Atomicity & Constraints

- D1 has no interactive transaction callback. `runAtomic()` uses D1 `batch()` (atomic, applied together) or local SQLite synchronous transaction. Never holds a DB transaction across R2/network work.
- `rawBatch()`: max 100 statements, each max 100 bound parameters.
- Exercise attempts are immutable (`practice_attempt_is_immutable` trigger).
- Quiz finalization is atomic one-time; score/correctness/target/revision/awards are server-owned.

---

## 5. Authentication & Session Architecture

### Identity model
- Only the exact `ADMIN_EMAIL` is an administrator; stale admin roles are demoted.
- Users have username + optional email. Unlinked emails use reserved `.invalid` placeholder addresses (`<username>@MahadiLabs.local`). Placeholder addresses cannot sign in.
- Google OAuth linking requires explicit logged-in account linking — never silent email matching.

### Sessions
- Host-only `Secure`/`HttpOnly`/`SameSite=Lax` cookies in production.
- Database stores only **token digests**, never plaintext tokens.
- Password/channel changes and reset proof consumption **revoke competing bearers atomically**.
- Per-device session management via `sessions` table.

### Password hashing
- PBKDF2, versioned. Target 600,000 rounds. `PBKDF2_ITERATIONS` and `PBKDF2_VALIDATED_ITERATIONS` must match in production (verified via `pnpm password:probe`).
- Legacy bcrypt/PBKDF2 hashes verify and upgrade via credential CAS. Never silently weaken work factor on failure.

### Recovery channels

| Channel | Mechanism |
|---|---|
| SMS recovery | HTTPS, bounded, fail-closed. OTPs/phone numbers/SMS bodies never logged. Loopback test gateway cannot operate in workerd. |
| Security questions | Hashed answers; per-account throttling via `security_recovery_limits`. |
| Admin-assisted recovery | `admin_recovery_requests` table; one browser-bound reset grant; no code passed between people. |
| Self-service erasure | Recent authenticated learner, exact typed intent, rate limiting, same-statement live-session recheck. Cookie cleared only after commit. |

---

## 6. Assessment & Trust Model

### Trust boundaries

| Decision | Owner | Location |
|---|---|---|
| Score, correctness, target, question revision, awards | Server | `src/db/queries/learning.ts`, `src/actions/quiz-submit.ts` |
| Quiz issuance | Server | `issued_assessment_attempts` (server-owned snapshot) |
| Quiz finalization | Atomic, one-time | `quiz_attempts` with `verified=1`, `xpEarned` snapshot |
| Exercise XP | Client (practice only, self-reported) | Browser; zero verified mastery |
| Certificate eligibility | Server recheck | 80% verified final, immutable issuance record |

### Flow
1. Server issues an assessment (`issued_assessment_attempts` with `questions_json`, `expires_at`). Answer keys never enter client props.
2. Learner submits choices. Only choices belonging to a server-issued, unexpired, owned assessment can be finalized.
3. Atomic one-time finalization writes `quiz_attempts.verified=1`, `xpEarned` (immutable), updates `user_learning_stats` via triggers.
4. Migration 0017 snapshots actual incremental `xp_earned` inside atomic finalization before summary triggers run. Historical NULL = unknown, never reconstructed.
5. Certificates: 80% verified final policy, immutable random issuance/name/date/hash records; public lookup returns minimal fields.

### XP model
- Canonical: `xp = lessons_completed * 10 + quiz_points * 5 + perfect_quizzes * 15` (0011).
- 0024: First-attempt quiz XP only (+2 correct / −2 incorrect floored at 0, +10 first perfect; retakes earn nothing).
- 0017: Actual `xp_earned` snapshotted inside atomic finalization.
- 0027: `other_xp` counter for non-quiz/lesson/exercise events; ledger in `user_xp_events`.
- Browser coding exercise results are **practice only** — zero verified XP, self-reported once.
- Historical client-scored quiz results are historical evidence only; a verified final retake at 80% is required for certification.

---

## 7. Python Runner Architecture (`runner/`)

### Isolation
- Learner Python executes **only** in a disposable module Worker hosted by an independent runner origin inside a sandboxed iframe.
- Never runs in the authenticated app origin, its DOM, or its Worker context.
- Runner has **no app bindings, auth routes, or credentials**.

### Bridge contract (postMessage)
- Validate exact parent/runner origins, message source, `runID`, random capability token. No arbitrary URL/query.
- Send only bounded code, stdin, execution results — never app cookies/tokens/user records.

### Lifecycle
- Mounting an editor starts warming the runner iframe + Python assets immediately.
- Each complete program run consumes an **unused interpreter**, retained through all input prompts; never reused for a separate program after executing learner code.
- One clean interpreter may be prewarmed behind a persistent trusted iframe coordinator.
- `Stop` disposes execution resources; pagehide/final unmount terminates running/waiting programs.

### Timeouts

| Budget | Limit |
|---|---|
| Active elapsed | 5 seconds |
| Input wait | 120 seconds |
| Absolute program lifetime | 300 seconds |

### Assets
- Self-hosted pinned Pyodide with verified hashes and licenses. Standard library uses pinned extensionless stdlib resource with inline disposition (never ZIP download URL). No user-selected package URLs.
- Live input uses feature-tested JSPI with a real suspension probe; unsupported browsers use explicit batch stdin (no automatic rerun).

---

## 8. Storage / Drive Architecture (R2)

### Quotas & reservations

| Cap | Value |
|---|---|
| Per-file | 10 MiB |
| Per-user retained | 100 MiB |
| Global retained cap | 9,800,000,000 bytes |
| Monthly Class A operations | 900,000 |
| Monthly Class B operations | 9,000,000 |
| PUTs per user per hour | 30 |

- Capacity reserved **atomically before** consuming an upload stream/performing a PUT.
- Quotas include reservations, old overwrite versions, and objects awaiting deletion.
- DELETE is free; retained storage is not monthly upload turnover.

### Object model
- Every object: immutable key, inventory record, durable cleanup path.
- Overwrites require `expectedVersion` at admission and finalization.
- Failed deletes remain unreconciled/dead-lettered; no catch that reports success.
- `STORAGE_PAUSED` is a rolled-out flag, not cancellation of in-flight work.

### Allowlist
- 56 extensions in `src/lib/storage.ts` (documents, macros, images, web files, archives). Single policy used by picker and both upload paths.
- Stream binary bytes without text/NUL rejection; preserve exact length checks; recognizable executable-prefix rejection.
- **Not malware scanning.** No antivirus runs on uploads. Existing quarantine flags remain authoritative.

### Downloads & sharing
- Authenticate/authorize **before** R2. Always `attachment`, `nosniff`, `private,no-store`.
- Shared Python opens read-only with "Save a copy"; never auto-executes a shared file.

### Erasure
- Account erasure queues objects before deleting metadata; erases identifying feedback (not NULL-pseudonymized).
- Self-service erasure requires recent authentication, exact confirmation, rate admission, same-statement live-session recheck.
- Sole operator deletion needs controlled transfer.

---

## 9. Jobs / Cron Architecture

Two Cron triggers on the app Worker (`wrangler.jsonc`):

| Job | Schedule | Purpose |
|---|---|---|
| Hourly maintenance | Hourly UTC | `rebuildLeaderboardCache()` (top 1,000), `computeDailyStats` today, `catchUpDailyStats()` (up to 2 missing/stale days from preceding 31) |
| Midnight | Midnight UTC | `computeDailyStats('yesterday')` — finalizes yesterday |

### Leaderboard cache
- `leaderboard_cache` table: rank (1–1000), userId, total_xp, updated_at.
- One publisher via conditional lease; DELETE+INSERT+publication metadata in one atomic batch; any failure rolls back.
- Ordinary leaderboard/rank remain live indexed P1 reads; snapshot is optional reporting, never auth or certificate authority.

### Daily stats
- `computeDailyStats(day)` reads max 100,001 per-user/day rows; publishes only when input ≤100,000. Over-limit → previous snapshot stays intact, job returns `over-limit`.
- Leases: 120 seconds per date/snapshot. Jobs return `complete`/`busy`/`over-limit`. Completed lease records pruned after 31 days (batches ≤1,000).
- `catchUpDailyStats()` checks last 31 closed UTC dates, newest first; retries at most 2 missing/stale publications per invocation.

---

## 10. UI / Design System

All styling lives in `src/app/globals.css`. The system is token-driven and enforced by `tests/theme-tokens.test.ts`.

### Colour tokens (`:root` light / `.dark` dark)

| Family | Light solid | Dark solid | Use |
|---|---|---|---|
| `primary` | `#0b6a83` | `#22d3ee` | Actions, links, brand |
| `success` | `#059669` | `#34d399` | Correct, passed, output |
| `warning` | `#d97706` | `#fbbf24` | Caution, tips |
| `danger` | `#e11d48` | `#fb7185` | Errors, destructive |
| `highlight` | `#7c3aed` | `#a78bfa` | Concepts, secondary emphasis |
| `info` | `#0284c7` | `#38bdf8` | Neutral notes |

Each family has five steps: `bg-X` (solid), `text-X-foreground` (on solid), `text-X-text` (coloured text), `bg-X-subtle` (tint fill), `border-X-border` (tint border).

### Neutrals
`background`, `muted`, `card`, `popover`, `border`, `border-subtle`, `foreground`, `muted-foreground`. `bg-scrim/60` dims behind dialogs (only token with opacity).

### Code text (`--syn-*`)
Catppuccin Latte (light) / Mocha (dark): `syn-fg`, `syn-keyword`, `syn-string`, `syn-number`, `syn-comment`, `syn-operator`, `syn-def`, `syn-builtin`, `syn-meta`, `syn-line-number`, `syn-cursor`.

### Shape, type, elevation
- **Radius:** `--radius` = `0.75rem`; `rounded-md` tags, `rounded-lg` controls, `rounded-xl` cards, `rounded-2xl` sections, `rounded-full` pills.
- **Shadow:** `shadow-card` only, tuned per theme.
- **Fonts:** `font-sans` = Inter; `font-mono` = Python documentation stack (Menlo, Consolas, Monaco…).
- **Type scale:** `text-3xs` (10px) through `text-4xl`; app sizes `text-code` (13px), `text-md` (15px). No pixel text sizes.
- **Spacing:** 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 12.

### Themes
- Dark is default. Theme cookie `MahadiLabs_theme`, read on server so `<html class="dark">` is correct in first byte (no flash).
- `dark:` variant bound to `.dark`; colour never needs a `dark:` pair.

### UI Kit (`src/components/ui.tsx`)

| Component | Props / Notes |
|---|---|
| `Button` | variant: primary/secondary/outline/ghost/danger/danger-outline/warn/link; size: xs/sm/md/lg/icon-* |
| `ButtonLink` | `asChild` wrapping Next.js `<Link>` |
| `Card` | `p-5`, glow, hover-lift built in |
| `Badge` | tone: neutral/primary/good/warn/bad (semantic grading meaning) |
| `Progress` | `value`, `label`; server-rendered, zero JS |
| `Input`, `Select`, `Field` | Consistent chrome; `inputClass` shared |
| `PageHeader` | Eyebrow, `>` prompt, gradient title, blinking cursor |
| `Stat` | label, value, hint, icon |
| `EmptyState` | title, body, action |

### Effects catalog (unlayered classes)
`dot-grid-bg`, `glass-card`, `shell-header`, `shell-page-enter`, `glow-card`, `hover-lift`, `card-glow-top`, `gradient-heading`, `float-up`, `slide-up`, `pop-in`, `stagger-grid`, `pulse-ring`, `gradient-border-spin`, `progress-shimmer`, `row-sweep`, `heatmap-pop`, `earned-badge-glow`, `nav-scroll-hide`, `flashcard-*`, `terminal-*`, `page-center`.

`prefers-reduced-motion: reduce` shortens all animations to near zero.

### Accessibility baseline
- Focus: 2px `--primary` outline on `:focus-visible` (unlayered, cannot be removed by components).
- Phone width: every route fits 360px; grids without `grid-cols-*` get one shrinkable column.
- Touch: icon-only kit buttons have 44px minimum hit area on coarse pointers.
- Automated: `pnpm test:a11y` runs axe on dashboard (both themes) and playground.

**Known debt:** Light-theme contrast below 4.5:1 for `--primary` and `--warn`; focus rings ~1.2–1.3:1. Planned for Phase 4.

### Rules for agents (binding)
1. Use only colour tokens; no hex, no Tailwind default palette, no opacity on colour tokens (except `bg-scrim/60`), no `dark:` colour classes, no pixel text sizes.
2. Family by meaning, step by job.
3. Code text uses `text-syn-*` only.
4. Reuse kit components and effects catalog before adding new styles.
5. Do not restyle allowlisted literals (Google/WhatsApp marks, `global-error.tsx`, `theme-color` meta).

---

## 11. Curriculum Content Pipeline

```
script/content.mjs          # Regenerates lesson/curriculum JSON
script/auto-version.mjs     # Rewrites package.json version from src/content/changelog.json
```

- `pnpm content` runs automatically via `predev`/`prebuild`.
- Content-addressed curriculum contains **no questions, keys, exercises, solutions, or learner data**.
- Public curriculum metadata is cached (fingerprinted URLs, ETags). Personalized HTML, assessments, private files, errors remain `private,no-store`.

---

## 12. Observability & Logging

- `src/lib/observability.ts` — `logEvent()` with structured request context, UUID correlation, sensitive-field redaction.
- Every HTTP route uses `withApiContext`.
- `database.query` sampled events (5% default; all ≥250 ms and all failures logged). No SQL, bind values, or error messages in logs.
- Health endpoint: `ok`/`degraded`/`error`; checks R2 binding presence (not a live provider write); never cached.
- `DB_LOG_SAMPLE_RATE` defaults to `0.05`.

---

## 13. Deployment & Release

### Build pipeline

```
pnpm prebuild   (auto-version + content)
pnpm build      (next build → .next)
pnpm build:cf   (clean-build + opennextjs-cloudflare build → .open-next)
```

- Production is **OpenNext on Cloudflare Workers** with native `DB` (D1), `BUCKET` (R2), `ASSETS` bindings.
- Next Node runtime. `src/middleware.ts` retains Edge middleware; no competing `src/proxy.ts`.
- `wrangler.jsonc` configures Workers, Cron triggers, vars/secrets. `runner/wrangler.jsonc` configures the separate runner Worker.

### Environment separation
- Production and staging: separate Workers, D1, R2, OAuth callbacks, secrets.
- `NEXT_PUBLIC_*` variables are build inputs; must match selected environment.
- Secrets via `wrangler secret put`; never committed. `ADMIN_PASSWORD` needed only for deliberate operator provisioning.

### Release process
- `pnpm release` → `pnpm release:codebook` + `bash script/scrub-release.sh`.
- Source ZIP excludes databases/WALs, localenv, uploads, logs, node_modules, private source maps, build state.
- Record ZIP SHA-256, dependency inventory, test evidence, complete file manifest.

---

## 14. Verification & Quality Gates

| Command | Purpose |
|---|---|
| `pnpm typecheck` | `tsc --noEmit` + `tsc -p tsconfig.worker.json` |
| `pnpm lint --max-warnings=0` | ESLint |
| `pnpm test` | Full Vitest suite |
| `pnpm test:security` | Curated security test list |
| `pnpm test:integration` | Curated integration test list |
| `pnpm test:coverage:check` | V8 coverage: 70% lines/functions/statements, 60% branches, **95% password module** |
| `pnpm docs:validate` | Redocly lint openapi.yaml |
| `pnpm verify` | Readiness + editor assets + assessment boundary checks |
| `pnpm build:cf` + `pnpm verify:bundle` | Cloudflare build + bundle gate (64 MiB uncompressed) |
| `pnpm test:worker` | Wrangler dry-run + smoke test |
| `pnpm test:a11y` / `pnpm test:runner` | Playwright accessibility + runner browser tests |
| `pnpm test:visual` | Visual regression screenshots |
| `pnpm benchmark:database` | Local SQL measurements |
| `pnpm audit:deps` / `pnpm sbom:generate` / `pnpm scan:secrets` | Supply chain checks |

CI runs on PRs, main pushes, weekly Mondays 03:17 UTC, and manual dispatch. Browser suites (a11y, runner, e2e) are **not** run in CI — run locally.

---

## 15. Module Ownership Map (P2 Domain Refactor)

| Domain | File | Responsibility |
|---|---|---|
| Users | `src/db/queries/users.ts` | Identity, profile, role, daily goal, username/email lookup |
| Auth | `src/db/queries/auth.ts` | Recovery, provider-linking, atomic attempt counters |
| Sessions | `src/db/queries/sessions.ts` | Session CRUD, expiry, digest storage, credential CAS |
| User-record | `src/db/queries/user-record.ts` | Minimal primary identity lookup (no circular imports) |
| Learning | `src/db/queries/learning.ts` | Lessons, notes, bookmarks, activity, reviews, achievement sync |
| Analytics | `src/db/queries/analytics.ts` | Progress, canonical XP, indexed rank, display histories |
| Files | `src/db/queries/files.ts` | Metadata, sharing, access, quota displays |
| Notifications | `src/db/queries/notifications.ts` | Feed, receipt, publication ownership |
| Certificates | `src/db/queries/certificates.ts` | Issuance, verification, immutable records |
| Admin | `src/db/queries/admin.ts` | Projections, pagination, shared-file views, feedback |

---

## 16. System Invariants (Hard Rules from AGENTS.md)

- **No runtime DDL.** Migrations own schema; existing migrations immutable.
- **One driver boundary.** `src/db/client.ts` is the only place touching D1/SQLite.
- **No async transaction across R2.** `runAtomic` executes synchronously.
- **D1 100-parameter budget.** Max 100 bound parameters per statement; 100 statements per batch.
- **Primary for decisions.** Auth, revocation, quotas, file grants, certificate validity, mutations stay on primary.
- **Read-after-write barrier.** Completed primary write invalidates read cursor; next display read goes through `first-primary`.
- **XP authority.** `user_learning_stats` is canonical; `user_learning_totals` is a derived view. Historical award dates must not be invented.
- **Immutable practice.** Exercise attempts cannot be updated.
- **Atomic finalization.** Quiz finalization is one-time and bounded; server-owned.
- **Erasure cascades.** Per-user summary/cache rows cascade on account erasure; identifying feedback erased, not NULL-pseudonymized.
- **Public caching.** Only fingerprinted static assets and explicitly projected curriculum metadata. No cookies, request IDs, or D1 bookmarks on public responses.
- **No `better-sqlite3` in app code.** Never statically import or add to `serverExternalPackages`.
- **No S3 SDK or R2 access-key path.** Use native bindings only.
- **Missing production bindings fail closed.** `ALLOW_LOCAL_DATABASE`/`ALLOW_LOCAL_STORAGE` never deployed to Workers.
- **Never commit to main.** Work on branches, merge through PR with green CI.
