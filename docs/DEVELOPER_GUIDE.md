# PyLabs Developer & Engineering Guide

A comprehensive architectural, operational, and development guide for PyLabs, an interactive Python learning platform engineered for Cloudflare Workers, native D1 SQLite, R2 object storage, and isolated client-side WebAssembly Python execution.

---

## 1. Architecture Overview

```
+-----------------------------------------------------------------------------------+
| Browser Client                                                                    |
|  +-----------------------------+       +---------------------------------------+  |
|  | Main Application Origin     |       | Sandboxed Runner Origin (iframe)      |  |
|  | (https://mahadi.net)        |       | (https://runner.mahadi.net)           |  |
|  |                             |       |                                       |  |
|  | - Next.js UI / React 19     | post- | - Pyodide WebAssembly Python Worker   |  |
|  | - CodeMirror 5 Editor       | ===== | - JSPI Live Input Suspension          |  |
|  | - Font Scaling & Themes     | Msg   | - Watchdog Timers (5s exec / 120s in) |  |
|  | - Feedback & Telemetry UI   |       | - Isolated memory & zero app cookies  |  |
|  +--------------+--------------+       +---------------------------------------+  |
+-----------------|-----------------------------------------------------------------+
                  | HTTPS (Strictly Private / Secure)
                  v
+-----------------------------------------------------------------------------------+
| Cloudflare Edge Network (OpenNext on Cloudflare Workers)                          |
|                                                                                   |
|  - Edge Middleware & WAF abuse protection                                         |
|  - Next.js Server Actions & Streaming HTML (Node.js runtime emulation)           |
|  - PBKDF2 Password Hashing (100,000+ rounds) & Host-only Session Cookies          |
|  - Rate-limiting (IP / Account Distributed Sliding Windows)                       |
|  - Background Scheduled Cron Maintenance (Hourly & Daily tasks)                   |
+--------+---------------------------------------------------------+----------------+
         |                                                         |
         v                                                         v
+------------------------------------+  +-------------------------------------------+
| Cloudflare D1 Database             |  | Cloudflare R2 Storage                     |
|                                    |  |                                           |
| - Primary SQLite DB Binding        |  | - Private Bucket for Cloud Drive files    |
| - Migrations 0001–0029             |  | - 25 MiB per file / 100 MiB per user cap  |
| - Read Sessions Replication        |  | - 56 Approved File Extensions             |
| - Indexed XP & Spaced Review State |  | - Authenticated Range & Download Handlers |
+------------------------------------+  +-------------------------------------------+
```

---

## 2. Prerequisites & Local Environment

### Required Software
- **Node.js**: v24.x (Active LTS)
- **Package Manager**: `pnpm` at the version pinned in `package.json#packageManager` (`corepack enable pnpm`)
- **Python**: 3.10+ (for security scanning scripts)
- **Wrangler**: Installed via devDependencies for Cloudflare interaction

### Local Configuration
1. Copy example environment configuration:
   ```bash
   cp .env.example .env.local
   ```
2. Verify local parameters in `.env.local`:
   ```ini
   ALLOW_LOCAL_DATABASE=true
   ALLOW_LOCAL_STORAGE=true
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_PYTHON_RUNNER_URL=http://localhost:8788/python-runner.html
   PBKDF2_ITERATIONS=100000
   ADMIN_EMAIL=admin@mahadi.net
   ```
3. Install dependencies and compile vendor assets:
   ```bash
   pnpm install --frozen-lockfile
   pnpm runner:assets
   pnpm db:migrate:local
   ```
4. Start development processes:
   - **Terminal 1** (Python Runner Web Worker Server):
     ```bash
     pnpm runner:dev
     ```
   - **Terminal 2** (Main Next.js Application):
     ```bash
     pnpm dev
     ```

---

## 3. Database & Migrations

The database layer runs on Cloudflare D1 in production and `better-sqlite3` in local test environments.

### Invariants & Best Practices
- **No Runtime DDL**: Schema modifications must be written as immutable numbered migrations in `migrations/*.sql`.
- **Atomic Operations**: D1 does not support interactive transactions across `await` network calls. Use raw multi-statement atomic batches (`rawBatch`), `ON CONFLICT` upserts, or single-statement CAS.
- **Statement Parameter Budget**: Respect D1's 100-bound-parameter limit per statement.
- **Read Replication**: Queries supporting read replication utilize `AsyncLocalStorage` request-scoped D1 Sessions. Writes always target primary and invalidate display read cursors.

### Complete Migration Sequence
| Migration | Name | Description |
|---|---|---|
| `0001` | `initial_schema.sql` | Users, sessions, progress, notes, feedback, certificates |
| `0002` | `admin_recovery_backfill.sql` | Administrative accounts recovery indexes |
| `0003` | `drop_online_heartbeats.sql` | Privacy-focused elimination of persistent activity tracking |
| `0004` | `notifications.sql` | Broadcast and user-targeted notifications schema |
| `0005` | `notification_dismissals.sql` | Per-user notification dismissal tracking |
| `0006` | `leaderboard_overrides.sql` | Leaderboard score adjustment controls |
| `0007` | `notifications_version_index.sql` | Release changelog version lookup indexes |
| `0008` | `assessment_integrity.sql` | Server-scored quiz attempts and answer verification |
| `0009` | `auth_security.sql` | Password reset tokens, security questions, lockout counters |
| `0010` | `storage_accounting.sql` | Cloud Drive file inventory, versions, and capacity tracking |
| `0011` | `database_scaling.sql` | Query optimization, daily activity stats, and indexing |
| `0012` | `privacy_retention.sql` | Self-service account erasure queue and tombstoning |
| `0013` | `observability.sql` | Diagnostic counters and anonymized failure metrics |
| `0014` | `performance_indexes.sql` | Partial indexes on unread notifications and learning stats |
| `0015` | `summary_tables.sql` | Leaderboard snapshot tables and hourly batch worker state |
| `0016` | `read_budget.sql` | Atomic playground execution counters and budget checks |
| `0017` | `quiz_xp_awards.sql` | Immutable audit log of awarded quiz XP |
| `0018` | `xp_and_timers.sql` | Reading timer verification, streak calculation, achievements |
| `0019` | `quiz_indexes_and_rewards.sql` | Quiz performance acceleration and reward tracking |
| `0020` | `user_font_preferences.sql` | Learner text scale preferences (global & per-page) |
| `0021` | `clear_previous_notifications.sql` | Purges legacy test notifications for clean learner on-boarding |
| `0022` | `backup_and_reset_progress.sql` | Backs up then zeroes learning progress/XP (destructive; see rollback runbook) |
| `0023` | `force_name_change.sql` | Adds the `users.force_name_change` moderation flag |
| `0024` | `first_attempt_quiz_xp.sql` | Quiz XP from first-attempt receipts (+2/−2 floored 0, +10 first perfect) |
| `0025` | `performance_indexes_2.sql` | Covering indexes for admin directory, leaderboard rank, file listings |
| `0026` | `drop_progress_backups.sql` | Drops the 0022 `backup_*` tables that account erasure never reached (irreversible; audit F007) |
| `0027` | `xp_ledger_completeness.sql` | Ledger events for quiz receipts and lesson completion; backfilled `other_xp` counter for the leaderboard (audit F016) |
| `0028` | `lesson_timer_off.sql` | Admin per-learner lesson timer switch (removed by 0029) |
| `0029` | `drop_study_timers.sql` | **Irreversible:** drops the study timer tables; timers removed from the product |
| `0030` | `xp_ledger.sql` | `xp_ledger`, the only record of an XP award; legacy key markers |
| `0031` | `xp_award_paths.sql` | Ledger award paths and the frozen `xp_award_baseline` |
| `0032` | `season_summaries.sql` | Ledger-derived `user_season_xp` and `user_season_course_xp` |
| `0033` | `season_close.sql` | `seasons`, `season_archive`, `season_course_archive` and close guards |
| `0034` | `season_badge_indexes.sql` | Indexes for season badges from the course archives |

---

## 4. Key Subsystems

### A. Python Execution Sandbox
- **Runner Origin**: Python runs strictly within an iframe hosted on an isolated runner origin (`runner.mahadi.net` or `localhost:8788`).
- **Worker Isolation**: Learner scripts execute inside a disposable Web Worker inside that iframe. It has no access to host cookies, session tokens, or the application DOM.
- **JSPI Live Input**: Standard `input()` calls suspend execution via WebAssembly JavaScript Promise Integration (JSPI) without restarting the program.
- **Watchdog Timers**:
  - Max active execution: 5.0 seconds
  - Max waiting on input: 120.0 seconds
  - Max total program lifetime: 300.0 seconds

### B. Font Size & Accessibility Engine
- **Storage Dual-Persistence**:
  - Stored in browser `localStorage` for instant zero-flicker hydration.
  - Synchronized to the `user_font_preferences` database table for authenticated learners.
- **Scope Options**:
  - `global`: Scales all course lessons, reference guides, and challenge pages uniformly.
  - `local`: Overrides font scaling strictly for the active page route.
- **Controls**:
  - Navigation dropdown with smooth micro-animations.
  - Inline steppers in lesson headers.
  - Floating accessibility button docked with iOS safe-area support.

### C. Feedback & Telemetry Engine
- **Submission**: Captures message text (up to 2,000 characters), an optional JPEG screenshot (up to 384 KiB and 1600×1600 pixels; the server rejects other formats and strips metadata segments such as EXIF), and diagnostic telemetry:
  - Operating system, browser and device category, derived from the user agent
  - Viewport dimensions and browser language
  - Page route shape only: IDs and slugs become `:item`; origin, query and hash are dropped
  - Client IP address from `CF-Connecting-IP` (no geolocation fields are stored)
- **Moderation UI**: `/admin/feedback` displays responsive screenshot thumbnails with click-to-zoom modal dialogs and full telemetry bars.
- **Lifecycle**: Unsaved feedback and screenshots are retained for at most 30 days and purged by the hourly background sweeper.

### D. Cloud Drive Storage
- **Caps**: 25 MiB maximum single file size, 10 files and 25 MiB per upload batch (checked in the uploader), 100 MiB total per user allowance.
- **Formats**: 56 allowed extensions including `.py`, `.ipynb`, `.json`, `.csv`, `.md`, `.txt`, `.png`, `.jpg`, `.pdf`, `.zip`.
- **Security**: Uploaded files are served as private attachments with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

---

## 5. Testing & Verification

Run the verification commands sequentially:

```bash
# Type check & Lint
pnpm typecheck
pnpm lint --max-warnings=0

# Unit & Integration Tests
pnpm test
pnpm test:security
pnpm test:integration

# Test Coverage Gate (Min: 70% lines/stmts, 60% branches, 95% password)
pnpm test:coverage:check

# Cloudflare Bundle & OpenNext Build
pnpm build:cf
pnpm verify:bundle
```

---

## 6. Production Deployment to Cloudflare Workers

1. **Verify Wrangler Configuration**: Inspect `wrangler.jsonc` bindings for `DB` (D1), `BUCKET` (R2), `ASSETS`, and environment variables.
2. **Outstanding Migrations**: `pnpm deploy:cf` (step 4) applies them in the safe order: expand migrations before the Worker deploy, contract migrations such as `0029_drop_study_timers.sql` after it, with their dropped tables archived to `backups/` first. Do not run `pnpm db:migrate:d1` by hand while a contract migration is pending.
3. **Deploy the Runner Worker** (installs and verifies the pinned Pyodide assets, builds, then deploys `runner/`):
   ```bash
   pnpm runner:deploy
   ```
4. **Deploy Application Worker** in the same change window:
   ```bash
   pnpm deploy:cf
   ```
5. **Verify Production Health**:
   - Access `https://mahadi.net/api/health` for liveness and readiness signals.
   - Test sign-in, Python execution, drive uploads, and feedback submission.
