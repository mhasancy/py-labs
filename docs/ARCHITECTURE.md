# System Architecture & Runtime Blueprint

## 1. Overview & Core Philosophy

**PyLabs** (also referred to as **PyQuest**) is a production-grade, interactive Python learning platform built with **Next.js 16 (App Router)** and deployed to **Cloudflare Workers** using `@opennextjs/cloudflare`.

### Fundamental Architecture Tenets:
1. **Zero Server Code Execution**: Learner Python code is **never** sent to or executed by the server. All code evaluation occurs 100% inside the user's browser tab via **Pyodide** (CPython compiled to WebAssembly). The backend is completely shielded from remote code execution vulnerabilities, resource abuse, and sandbox escaping.
2. **Dual Runtime Portability**: The application runs natively on **Cloudflare Workers (`workerd`)** in production using native D1 (`DB`) and R2 (`BUCKET`) bindings, while providing a zero-configuration local fallback using Node.js, `better-sqlite3`, and the local filesystem for rapid local development and automated testing.
3. **No Dynamic Schema Boot**: The application never executes schema DDL at startup. Database schema migrations are strictly owned by sequential SQL files in `migrations/`.
4. **Edge Metering Safety**: Background write polling (such as presence tracking) has been eliminated to prevent exhausting Cloudflare D1's metered write quotas. Object storage operations are protected by global monthly byte limits (9.8 GB) and Class A operation limits (900,000 requests).

---

## 2. Technology Inventory

| Layer | Component | Version | Role in Architecture |
|---|---|---|---|
| **Framework** | Next.js | `16.3.3` | App Router, Server Actions, SSR, route handlers |
| **UI Library** | React / React DOM | `19.2.8` | Component rendering, server and client components |
| **Edge Adapter** | `@opennextjs/cloudflare` | `1.20.5` | Compiles Next.js into Cloudflare Worker bundle |
| **Deployment** | Wrangler | `^4.127.1` | Cloudflare CLI for resource binding and edge deployments |
| **Database** | Cloudflare D1 / SQLite | Cloudflare D1 / `better-sqlite3` `12.11.1` | Relational storage for users, progress, reviews, bookmarks |
| **ORM** | Drizzle ORM | `^0.45.2` | Type-safe SQL query builder and schema abstraction |
| **Object Store** | Cloudflare R2 / Local FS | Native `BUCKET` binding / `storage/uploads` | Blob storage for user files ("My Drive") |
| **Python Runtime** | Pyodide | `v314.0.5` | CPython 3.14 WebAssembly runtime in the browser |
| **Styling** | Tailwind CSS | `v4` (`@tailwindcss/postcss`) | CSS design tokens, dark/light themes |
| **UI Primitives** | Radix UI | `^1.6.7` | Accessible UI dialogs, dropdowns, accordions, tabs |
| **Charts** | Recharts | `^3.2.1` | Analytics charts on the admin dashboard |
| **Testing** | Vitest / Playwright | `4.1.11` / `1.62.1` | Fast unit/integration tests and browser E2E tests |

---

## 3. High-Level Request & Data Flow

```mermaid
flowchart TD
    subgraph Browser ["User Browser Environment"]
        UI["React 19 UI (Client Components)"]
        WASM["Pyodide WebAssembly (CPython 3.14)"]
        UI <-->|"Runs Python locally"| WASM
    end

    subgraph Edge ["Cloudflare Workers Edge Network (Production)"]
        CF_Worker["OpenNext Worker (.open-next/worker.js)"]
        D1[("Cloudflare D1 (env.DB)")]
        R2[("Cloudflare R2 (env.BUCKET)")]
        CF_Assets["Static Assets (env.ASSETS)"]
    end

    subgraph Local ["Local Development Fallback (Node.js)"]
        Node_Server["Next.js Dev Server (Node 22)"]
        Local_DB[("Local SQLite (pyquest.db)")]
        Local_FS[("Local Disk (storage/uploads)")]
    end

    Browser -->|"HTTP / Server Actions"| CF_Worker
    Browser -.->|"Local Development"| Node_Server

    CF_Worker -->|"Drizzle async queries"| D1
    CF_Worker -->|"Native object streaming"| R2
    CF_Worker -->|"Serves _next/static"| CF_Assets

    Node_Server -->|"Dynamic lazy import"| Local_DB
    Node_Server -->|"node:fs streaming"| Local_FS
```

---

## 4. Dual Runtime Architecture: Edge vs. Node

A major technical achievement of this codebase is that a single unified query layer (`src/lib/queries.ts`) and storage layer (`src/lib/storage.ts`) operates across two fundamentally distinct execution runtimes:

### 4.1 Production: Cloudflare Workers (`workerd`)
* **Context Resolution**: In production, `src/db/client.ts` calls `@opennextjs/cloudflare`'s `getCloudflareContext()` dynamically to retrieve `env.DB` (the D1 binding).
* **Bundle Protection**: Native Node addons (like `better-sqlite3`) and Node-only standard modules (like `node:fs` with write access) **cannot run on workerd**.
  * `better-sqlite3` is kept as a `devDependency`.
  * In `src/db/client.ts`, `better-sqlite3` is imported via an opaque runtime dynamic expression (`['better', 'sqlite3'].join('-')`). Next's static build tracer does not trace opaque specifiers, preventing native binaries from leaking into `.open-next/worker.js`.
  * Pre-deployment verification (`script/verify-worker-bundle.mjs`) scans all generated files in `.open-next` to guarantee zero native binaries.

### 4.2 Development & Testing: Local Node.js
* When `getCloudflareContext()` fails (under `next dev`, `vitest`, or Node CLI scripts), the runtime gracefully falls back to:
  * **Database**: Local file-backed SQLite database (`pyquest.db`), using `better-sqlite3` with WAL mode (`PRAGMA journal_mode = WAL`), foreign keys enabled, and a 5-second busy timeout.
  * **Storage**: Local filesystem under `storage/uploads` (or `process.env.STORAGE_DIR`).

### 4.3 Runtime Contract Comparison

| Feature | Cloudflare Production | Local Development |
|---|---|---|
| **Host** | Cloudflare Workers (`workerd`) | Node.js 22 |
| **Database Driver** | Drizzle D1 (`drizzle-orm/d1`) | Drizzle SQLite (`drizzle-orm/better-sqlite3`) |
| **Transactions** | `db.batch()` via `runAtomic()` | `BEGIN ... COMMIT` via `runAtomic()` |
| **Write Metrics** | `result.meta.changes` via `rowsWritten()` | `result.changes` via `rowsWritten()` |
| **Insert ID** | `result.meta.last_row_id` via `insertedRowId()` | `result.lastInsertRowid` via `insertedRowId()` |
| **Object Storage** | Native R2 `BUCKET` binding | Local directory `storage/uploads` |
| **Passwords** | Web Crypto PBKDF2-SHA256 | Web Crypto PBKDF2-SHA256 |
| **Legacy Passwords** | bcrypt verified lazily, then upgraded | same |

---

## 5. Course Content Pipeline (Build-Time, Not Runtime)

Course content is completely decoupled from the database:

```mermaid
flowchart LR
    A["content/*.json (Modules, Quizzes, References)"] -->|"script/content.mjs (predev / prebuild)"| B["src/content/bundle.json"]
    B --> C["src/content/index.ts (Type-safe accessors)"]
    C --> D["Server Components & Pages"]
```

* **Zero Database Queries for Curriculum**: All modules, lessons, quizzes, code exercises, cheat sheets, and references are versioned in Git under `content/*.json`.
* **Automated Compilation**: The `script/content.mjs` script compiles and validates these files before every `next dev` and `next build` (configured via `predev` and `prebuild` scripts in `package.json`).
* **Curriculum Scale**:
  * 6 Modules
  * 29 Lessons
  * 290 Quiz Questions
  * 53 Interactive Exercises
  * 171 Python Reference Entries
  * 124 Cheat Sheet Rows
* **Implication**: Course content changes require **zero database migrations** or database downtime.

---

## 6. Route Hierarchy & Access Control

The application contains 40+ routes categorized into three distinct security zones:

### 6.1 Public & Educational Routes
Accessible anonymously without authentication:
* `/` — Landing page with interactive code terminal preview
* `/course` — Course overview and curriculum map
* `/module/[id]` & `/lesson/[id]` — Lesson content, reading material, and interactive coding labs
* `/quiz/[lessonId]` & `/quizzes` — Interactive multiple-choice quizzes
* `/practice` & `/practice/[moduleId]` — Code challenge playground with automated test runner
* `/reference` & `/reference/[category]/[id]` — Standard library and language reference dictionary
* `/cheatsheets` & `/cheatsheet/[id]` — Printable Python syntax cheat sheets
* `/flashcards` — Interactive flashcard study deck
* `/playground` — Free-form CPython sandbox
* `/leaderboard` — Platform-wide learner XP ranking
* `/signin`, `/signup`, `/forgot` — Authentication and account recovery workflows

### 6.2 Authenticated Learner Routes
Protected by session verification (`requireUser()` in `src/lib/session.ts`):
* `/dashboard` — Personal learning dashboard (streak, daily goal progress, recent activity)
* `/account` — Profile settings, phone verification, and security question setup
* `/files` — "My Drive" private object storage manager with upload and sharing controls
* `/notes` — Private per-lesson study notebook
* `/saved` — Bookmarked lessons, reference articles, and cheat sheets
* `/review` — Spaced-repetition Leitner flashcard review queue
* `/achievements` — Unlocked badges and learning trophies
* `/certificate` — Earned course completion certificates

### 6.3 Admin & Moderation Routes
Protected by strict role verification (`requireAdmin()` in `src/lib/session.ts`):
* `/admin` — System overview, aggregate platform statistics, and growth metrics
* `/admin/learners` & `/admin/users/[id]` — User management, account deactivation, session revocation, and role updates
* `/admin/activity` — Real-time platform-wide activity feed
* `/admin/recovery` — Operator review portal for assisted account recovery requests
* `/admin/feedback` — User bug reports and curriculum suggestions
* `/admin/notifications` — Platform-wide announcement broadcast manager
* `/admin/files` — Global storage quota monitor, per-user file audits, and emergency storage controls

---

## 7. Security Architecture & Boundary Controls

1. **Sandboxed Iframe Compatibility (CORS)**:
   * Next.js sets `crossorigin=""` on static script assets. When the application is embedded within sandboxed iframes (e.g., coding exercise previews or third-party LMS platforms), the origin becomes `null`.
   * In `next.config.ts`, `/_next/static/*` is explicitly configured with `Access-Control-Allow-Origin: *` to prevent CORS script execution blockage, while document and API routes remain strictly origin-restricted.
2. **Strict MIME & Attachment Headers**:
   * File downloads from `/api/files/[id]` always set `Content-Disposition: attachment; filename="safe-name"`. This prevents uploaded HTML, XHTML, or SVG files from executing client-side JavaScript in the application's domain (Stored XSS mitigation).
3. **Session Cookie Security**:
   * Session tokens are 32-byte cryptographically secure random values (`newToken()` using `crypto.getRandomValues`).
   * Cookies are flagged `httpOnly: true`, `sameSite: "lax"`, and `secure: true` in production.
4. **Rate Limiting & Anti-Abuse**:
   * Upload mutations are throttled to 30 uploads per user per hour.
   * Wrong security question answers trigger progressive lockouts via `security_recovery_limits`.
   * SMS OTP codes are hashed with SHA-256 and burned after 3 invalid attempts.
5. **Throttled Session Touches & Navigation Efficiency**:
   * `currentUser()` throttles `touchUser` activity updates to at most once per 5 minutes (`now() - 300s`), eliminating synchronous database writes during active route transitions while preserving accurate user telemetry.
   * Global transitions leverage `<NavigationProgress />` for instant visual feedback, while route skeletons mirror precise page layouts.
