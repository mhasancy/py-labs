# Database Architecture & Migration Guide

## 1. Overview & Data Layer Philosophy

PyLabs uses **Drizzle ORM** with an architecture engineered to support two distinct database drivers through a single unified, type-safe API:
1. **Cloudflare D1** (production) via `@opennextjs/cloudflare` and `drizzle-orm/d1`.
2. **Local SQLite** (development, testing, CLI tools) via `better-sqlite3` and `drizzle-orm/better-sqlite3`.

### Key Architectural Invariants:
* **Zero Boot-Time DDL**: The application never runs `CREATE TABLE` or schema changes at startup. The schema is owned exclusively by files in `migrations/`.
* **Async-First Contract**: All queries in `src/lib/queries.ts` are strictly `async` functions returning Promises. D1 only supports asynchronous querying; Drizzle's `better-sqlite3` query builder is thenable and awaits cleanly on both drivers.
* **Append-Only Event Design**: With the exception of `users` and `lesson_progress`, user activity is modeled as an append-only event log (`activity`, `exercise_attempts`, `quiz_attempts`, `review_items`). User XP, streaks, levels, and leaderboard ranks are calculated at read time from history rather than stored, allowing scoring rules to evolve without table rewrites.

---

## 2. Schema Dictionary

All tables are defined in `src/db/schema.ts` using `drizzle-orm/sqlite-core`.

### 2.1 Identity & Access Control

#### `users`
Core user account record.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Unique user identifier |
| `email` | TEXT | NOT NULL, UNIQUE | User email or placeholder (`<username>@MahadiLabs.local`) |
| `username` | TEXT | NULLABLE | Unique display username |
| `name` | TEXT | NOT NULL | Full or display name |
| `password_hash` | TEXT | NOT NULL | PBKDF2-SHA256 (or legacy bcrypt) hash |
| `role` | TEXT | NOT NULL, DEFAULT 'learner' | `'learner'` or `'admin'` |
| `active` | INTEGER | NOT NULL, DEFAULT 1 | 1 for active, 0 for deactivated |
| `image` | TEXT | NULLABLE | Profile picture URL |
| `school` | TEXT | NULLABLE | School or organization affiliation |
| `phone` | TEXT | NULLABLE | E.164 phone number for SMS OTP recovery |
| `phone_verified_at`| INTEGER | NULLABLE | Timestamp when phone ownership was verified |
| `daily_goal` | INTEGER | NOT NULL, DEFAULT 2 | Target completed lessons per day |
| `created_at` | INTEGER | NOT NULL | Epoch millisecond timestamp |
| `last_seen_at` | INTEGER | NULLABLE | Last user interaction timestamp |

#### `sessions`
Active session tokens.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `token` | TEXT | PRIMARY KEY | Opaque 32-byte URL-safe base64 token |
| `user_id` | INTEGER | NOT NULL, FK → `users.id` (CASCADE) | Associated user account |
| `created_at` | INTEGER | NOT NULL | Token creation timestamp |
| `expires_at` | INTEGER | NOT NULL | Expiration timestamp (default: 30 days) |

*Index*: `sessions_user_idx` on `(user_id)`.

#### `oauth_accounts`
Linked third-party identity providers (Google OAuth).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Record ID |
| `user_id` | INTEGER | NOT NULL, FK → `users.id` (CASCADE) | User ID |
| `provider` | TEXT | NOT NULL | Identity provider name (e.g. `'google'`) |
| `provider_account_id`| TEXT | NOT NULL | Unique provider subject/user ID |
| `email` | TEXT | NULLABLE | Provider email address |
| `created_at` | INTEGER | NOT NULL | Association timestamp |

*Unique Index*: `(provider, provider_account_id)`.

---

### 2.2 Learning & Progress Tracking

#### `lesson_progress`
Tracks whether a learner has viewed or completed a specific lesson.
* Unique constraint on `(user_id, lesson_id)`.
* Columns: `id`, `user_id`, `lesson_id`, `module_id`, `viewed_at`, `completed` (0/1), `completed_at`.

#### `exercise_attempts`
Records code challenge executions and submissions.
* Columns: `id`, `user_id`, `lesson_id`, `passed` (0/1), `hints_used`, `code` (submitted source), `created_at`.
* Index on `(user_id)`.

#### `quiz_attempts`
Records quiz submissions and scores.
* Columns: `id`, `user_id`, `scope` (`'lesson'`, `'module'`, `'final'`), `target_id`, `score`, `total`, `seconds`, `answers` (JSON), `created_at`.
* Index on `(user_id, scope, target_id)`.

#### `activity`
Chronological learning event feed (used for heatmap and streak calculations).
* Columns: `id`, `user_id`, `kind` (e.g. `'lesson'`, `'quiz'`, `'exercise'`), `detail`, `created_at`.
* Index on `(created_at)`.

#### `review_items`
Spaced-repetition Leitner review queue for questions missed by the learner.
* Unique constraint on `(user_id, lesson_id, question_index)`.
* Columns: `id`, `user_id`, `lesson_id`, `question_index`, `box` (interval index 0-5), `due_at`, `lapses`, `reviews`, `last_result` (0/1), `created_at`, `updated_at`.
* Index on `(user_id, due_at)`.

#### `achievements`
Badges earned by the learner.
* Unique constraint on `(user_id, code)`.
* Columns: `id`, `user_id`, `code` (e.g. `'first_quiz'`, `'streak_7'`), `earned_at`.

#### `notes` & `bookmarks`
* `notes`: One personal markdown note per lesson per user (`user_id`, `lesson_id`, `body`, `updated_at`).
* `bookmarks`: Saved references, lessons, or cheat sheets (`user_id`, `kind`, `target_id`, `created_at`).

---

### 2.3 Drive & Storage Metadata

#### `files`
Metadata for uploaded files stored in R2 (or local disk).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | File ID |
| `user_id` | INTEGER | NOT NULL, FK → `users.id` (CASCADE) | Owner user ID |
| `name` | TEXT | NOT NULL | Original filename |
| `mime_type` | TEXT | NOT NULL | Validated MIME type |
| `size` | INTEGER | NOT NULL | File size in bytes |
| `storage_key` | TEXT | NOT NULL, UNIQUE | Random R2 object key |
| `kind` | TEXT | NOT NULL, DEFAULT 'other' | File classification (`code`, `data`, etc.) |
| `created_at` | INTEGER | NOT NULL | Upload timestamp |

#### `file_shares`
File sharing grants with users or the administrator group.
* Columns: `id`, `file_id`, `recipient_user_id`, `share_key` (`'admin'` or `'user:<id>'`), `created_at`.
* Unique constraint on `(file_id, share_key)`.

---

### 2.4 Account Recovery & Security

* **`recovery_codes`**: Single-use SMS OTP codes (`user_id`, `code_hash`, `attempts`, `expires_at`, `used_at`).
* **`phone_verification_codes`**: Pending phone verification OTPs.
* **`security_questions`**: Hashed answers to learner security questions (`user_id`, `question_key`, `answer_hash`).
* **`security_recovery_limits`**: Rate limiting and brute-force lockouts for security question verification.
* **`admin_recovery_requests`**: Requests for operator-assisted password resets (`status`: `'pending'`, `'approved'`, `'rejected'`, `'used'`, `'expired'`).

---

### 2.5 Moderation & Operations

* **`feedback`**: Learner feedback submissions (`user_id`, `message`, `created_at`).
* **`notifications`**: Platform broadcast or targeted notifications (`user_id`, `title`, `message`, `link`, `type`, `version`, `created_at`).
* **`notification_reads`**: Per-user read tracking (`notification_id`, `user_id`, `read_at`).
* **`notification_dismissals`**: Per-user dismissals (`notification_id`, `user_id`, `dismissed_at`).
* **`leaderboard_overrides`**: Admin controls to exclude/include specific users on the public leaderboard (`user_id`, `included` (0/1), `updated_at`).

---

## 3. Driver Normalization Layer (`src/db/client.ts`)

Because Cloudflare D1 and `better-sqlite3` return different shapes and handle transactions differently, `src/db/client.ts` exposes four critical helper primitives:

### 3.1 `rowsWritten(result: unknown): number`
* `better-sqlite3` returns: `{ changes: number, lastInsertRowid: number }`.
* Cloudflare D1 returns: `{ meta: { changes: number, last_row_id: number } }`.
* `rowsWritten()` inspects both formats and returns the exact affected row count. This is security-critical for single-use token consumption and compare-and-set updates (e.g. `consumeAdminRecoveryGrant`).

### 3.2 `insertedRowId(result: unknown): number`
Returns the numeric ID of the last inserted row across both drivers.

### 3.3 `runAtomic(buildFn: (db: Db) => readonly [unknown, ...unknown[]]): Promise<void>`
* **D1 Path**: D1 does not allow holding a transaction open across network awaits. Instead, it supports `db.batch([stmt1, stmt2, ...])`, which sends an array of prepared statements in a single HTTP round-trip and applies them atomically.
* **SQLite Path**: `better-sqlite3` executes statements sequentially within an explicit `BEGIN ... COMMIT` block, rolling back on error.
* **Usage**:
  ```ts
  await runAtomic((db) => [
    db.update(users).set({ active: 0 }).where(eq(users.id, userId)),
    db.delete(sessions).where(eq(sessions.userId, userId)),
  ]);
  ```

### 3.4 Raw Parameterized SQL (`rawAll`, `rawGet`, `rawRun`)
For complex aggregate queries (such as leaderboard calculations and admin roll-ups), `rawAll(sqlString, params)` interpolates `?` placeholders safely into Drizzle `sql` fragments without SQL injection risk.

---

## 4. Authoring & Applying Migrations

### Migration Files
All migrations reside in `migrations/` with sequential numbering:
```
migrations/
├── 0001_initial_schema.sql
├── 0002_admin_recovery_backfill.sql
├── 0003_drop_online_heartbeats.sql
├── 0004_notifications.sql
├── 0005_notification_dismissals.sql
└── 0006_leaderboard_overrides.sql
```

### Steps to Add a New Migration:
1. Create a new file: `migrations/0007_<feature_name>.sql`.
2. Write additive, idempotent SQLite SQL statements (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN`, etc.).
3. Update `src/db/schema.ts` to mirror the new table/column definitions in Drizzle.
4. Apply the migration locally:
   ```bash
   pnpm db:migrate:local
   ```
5. Run automated tests to verify fresh migration behavior:
   ```bash
   pnpm test tests/migration-fresh.test.ts
   ```
6. Apply to remote D1 before production deployment:
   ```bash
   pnpm db:migrate:d1
   ```

---

## 5. Legacy SQLite Import & Data Rehearsal

To import data from an existing `pyquest.db` into Cloudflare D1 without data loss or corruption:

```bash
# 1. Generate clean SQL import file (runs integrity check & backfill on a temporary copy)
pnpm import:sqlite -- /path/to/legacy/pyquest.db

# 2. Inspect generated SQL
head -n 50 .data-import/pyquest-d1-import.sql

# 3. Apply to Cloudflare D1
pnpm exec wrangler d1 execute mahadi-labs --remote --file .data-import/pyquest-d1-import.sql
```

**Safety Guarantees**:
* The source database is never mutated (a temporary working copy is created).
* Sessions and one-time recovery grants are intentionally excluded to prevent stale credentials.
* IDs are strictly preserved.
* Foreign keys are temporarily deferred during import (`PRAGMA defer_foreign_keys = true`).
