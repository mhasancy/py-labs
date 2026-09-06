<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# PyLabs / PyQuest — AI Agent & Developer Operating Manual

> **Scope**: This document is the primary instruction manual for any AI coding assistant (Antigravity, Claude, Copilot, Cursor, Windsurf) or human engineer working on this repository.
>
> **Core Mandate**: PyLabs runs on **Cloudflare Workers (`workerd`)** via OpenNext in production, with native **Cloudflare D1** (`DB`) and **Cloudflare R2** (`BUCKET`) bindings. It retains a local **Node.js + `better-sqlite3` + local filesystem** fallback for development and testing. Any change that breaks the Cloudflare Workers runtime bundle or its portable data layer is a fatal regression.

---

## 1. Golden Rules & Invariants (NEVER VIOLATE)

### 1.1 Dual Runtime Isolation (Workers vs. Node)
* **RULE**: Never import `better-sqlite3` or any native Node addon at module scope.
  * In `src/db/client.ts`, `better-sqlite3` is imported lazily via an opaque dynamic runtime import (`['better', 'sqlite3'].join('-')`) ONLY when Cloudflare D1 binding `env.DB` is absent.
  * Next's output tracer scans static imports; a static `import "better-sqlite3"` will pull native binaries into `.open-next` and cause the Worker deployment to crash.
* **RULE**: Never add `better-sqlite3` to `serverExternalPackages` in `next.config.ts`. (Tested by `tests/next-config.test.ts`).
* **RULE**: Never import `@aws-sdk/client-s3` or direct S3 SDKs. Cloudflare R2 is accessed directly via native `env.BUCKET` binding methods (`put`, `get`, `head`, `delete`).

### 1.2 Database & Migration Invariants
* **RULE**: No runtime DDL. The application must perform **zero schema DDL at boot**.
  * The schema is owned strictly by files in `migrations/` (`0001_initial_schema.sql`, etc.).
  * Schema changes are applied via `pnpm db:migrate:local` (local SQLite) or `pnpm db:migrate:d1` (Cloudflare D1).
* **RULE**: Every query in `src/lib/queries.ts` MUST be `async` and MUST be `await`ed.
  * Cloudflare D1 only supports asynchronous execution.
  * ESLint rules `@typescript-eslint/no-floating-promises` and `@typescript-eslint/no-misused-promises` are set to `error` and run with `projectService` type information. A forgotten `await` will fail CI.
* **RULE**: Driver differences are normalized ONLY in `src/db/client.ts`.
  * Use `rowsWritten(result)` to get affected row count (`result.changes` on SQLite vs `result.meta.changes` on D1).
  * Use `insertedRowId(result)` to get the last insert row ID (`result.lastInsertRowid` on SQLite vs `result.meta.last_row_id` on D1).
  * Use `runAtomic(buildFn)` for atomic multiple statements. D1 has no interactive transactions (`BEGIN/COMMIT`), so it passes an array of unawaited Drizzle builders to D1's `db.batch()`. On SQLite, `runAtomic` executes inside a real `BEGIN / COMMIT` block.

### 1.3 Security & Storage Invariants
* **RULE**: Use Web Crypto PBKDF2-SHA256 for all passwords (`src/lib/password.ts`).
  * Never use bcrypt for newly hashed passwords. Worker CPU limits (~50-100ms) will throttle or terminate CPU-heavy pure-JS bcrypt.
  * Legacy bcrypt hashes are verified lazily and automatically upgraded to PBKDF2 upon successful sign-in.
* **RULE**: Uploaded files must be served with `Content-Disposition: attachment`.
  * Uploaded `.html`, `.svg`, etc., must download rather than render in-browser to prevent Stored XSS.
* **RULE**: Enforce Storage Quotas and Class A operation limits.
  * Per-file limit: `MAX_FILE_BYTES = 10 MB` (Server Actions body limit is 12 MB in `next.config.ts`).
  * Global monthly ceiling: `MAX_GLOBAL_MONTHLY_BYTES = 9.8 GB` (to stay within Cloudflare R2 free tier of 10 GB).
  * Monthly Class A mutations cap: `MAX_GLOBAL_MONTHLY_CLASS_A_OPS = 900,000` (free tier is 1,000,000).
  * Rate limit: `MAX_UPLOADS_PER_USER_PER_HOUR = 30`.
  * Emergency kill-switch: `process.env.STORAGE_PAUSED = "true"` halts all upload writes instantly.
* **RULE**: No Online Presence Polling.
  * `/api/online` and `online_heartbeats` table were intentionally removed. Never re-introduce per-tab heartbeat writes to D1 (which exhausts metered write quotas).
* **RULE**: Single Admin via `ADMIN_EMAIL`.
  * Only the exact email matching `process.env.ADMIN_EMAIL` receives the `admin` role (`src/lib/roles.ts`).
  * The first visitor to sign in does NOT become admin.
* **RULE**: Throttled User Activity Writes (`touchUser`).
  * `currentUser()` in `src/lib/session.ts` throttles `touchUser` activity writes to at most once per 5 minutes per user (`Math.floor(Date.now() / 1000) - 300`).
  * Never re-introduce unthrottled synchronous `UPDATE users SET lastSeenAt` database writes on every page navigation.
* **RULE**: Navigation Query Efficiency & In-Memory Memoization.
  * Never call heavy multi-table aggregations or global ranking queries (e.g. `progressSnapshot` or `leaderboard(500)`) in layout or navigation bars. Use targeted, isolated queries (e.g. `xpForUser`).
  * In-memory memoization (`verifiedVersionNotifications` set in `src/lib/queries.ts`) must be maintained for broadcast notification checks to avoid redundant `SELECT` queries on every navigation.

### 1.4 Client-Side Execution & CORS
* **RULE**: Python code executes 100% in the learner's browser tab via Pyodide v314 (CPython 3.14 WebAssembly).
  * The server NEVER executes learner Python code.
* **RULE**: `next.config.ts` must maintain CORS `*` header for `/_next/static/*` so embedded sandboxed iframes can load Next.js scripts without origin blocking.

---

## 2. Repository & Tech Stack Blueprint

```
Runtime: Node >=20.11 (dev/scripts) | Cloudflare Workers / workerd (production)
Framework: Next.js 16.3.3 (App Router, Turbopack, React 19.2.8)
Adapter: @opennextjs/cloudflare 1.20.5
Deployment Tooling: Wrangler ^4.127.1
Database: Cloudflare D1 (production) | better-sqlite3 12.11.1 (local dev/test)
ORM: Drizzle ORM 0.45.2
Storage: Cloudflare R2 (production) | Local filesystem storage/uploads (dev)
Styling: Tailwind CSS v4 (@tailwindcss/postcss, @theme inline)
Components: Radix UI primitives + Lucide icons + Recharts
Validation: Zod 4.5.4
Testing: Vitest 4.1.11 (unit/integration) | Playwright 1.62.1 (E2E)
```

### Key Directories & Files

```
├── .open-next/              # OpenNext build output (generated, never edit)
├── content/                 # Course source JSON files (modules, quizzes, references, cheatsheets)
├── docs/                    # Complete architecture, audits, runbooks, and specs
│   ├── ARCHITECTURE.md      # Master system architecture & data flows
│   ├── DATABASE_AND_MIGRATIONS.md  # D1 & SQLite schema & migration guide
│   ├── STORAGE_AND_R2.md    # R2 storage, quotas, and security defenses
│   ├── AUTHENTICATION_AND_SECURITY.md # Web Crypto sessions & auth guide
│   ├── CONTENT_AND_LEARNING_ENGINE.md # Content compiler & Pyodide engine
│   ├── DEVELOPER_GUIDE.md   # Setup, conventions, and test instructions
│   ├── CLOUDFLARE_DEPLOYMENT.md # Deployment runbook
│   └── DATA_IMPORT.md       # Legacy SQLite data migration runbook
├── migrations/              # Ordered SQL schema migrations (0001_initial_schema.sql, etc.)
├── script/                  # Automation, migration, seed, and verification scripts
│   ├── auto-version.mjs     # Version synchronization and bumping
│   ├── clean-build.mjs      # Build artifact cleanup (.open-next, .wrangler)
│   ├── content.mjs          # Content compiler: content/*.json -> src/content/bundle.json
│   ├── deploy-preflight.mjs # Preflight check ensuring D1 UUID is set
│   ├── import-sqlite.ts     # Converts legacy SQLite DB to D1 import SQL
│   ├── migrate-local.ts     # Applies migrations to local SQLite DB
│   ├── seed.ts              # Seeds local SQLite DB
│   ├── seed-d1.ts           # Seeds remote Cloudflare D1 DB
│   ├── verify-readiness.mjs # Validates async queries, bindings, and clean imports
│   └── verify-worker-bundle.mjs # Inspects .open-next to ensure zero native addons
├── src/
│   ├── app/                 # Next.js App Router (pages, layouts, server actions, route handlers)
│   │   ├── actions/         # Server Actions (auth, admin, learn, files, feedback, theme)
│   │   ├── admin/           # Admin portal (dashboard, learners, activity, recovery, files, feedback)
│   │   └── api/             # Route handlers (auth/google, files/[id])
│   ├── components/          # Reusable UI components & Radix wrappers
│   ├── content/             # Compiled course bundle and TypeScript accessors
│   ├── db/
│   │   ├── client.ts        # Database handle resolver (D1 binding vs local SQLite)
│   │   └── schema.ts        # Drizzle schema definitions (20+ tables)
│   └── lib/                 # Core domain logic
│       ├── achievements.ts  # Badge definitions & unlock checks
│       ├── password.ts      # Web Crypto PBKDF2-SHA256 & bcrypt dual verification
│       ├── python.ts        # Pyodide WASM loader and runner
│       ├── queries.ts       # 120+ async query functions (portable Drizzle layer)
│       ├── recovery.ts      # Account recovery (SMS OTP, security questions, admin reset)
│       ├── review.ts        # Spaced-repetition Leitner interval ladder
│       ├── roles.ts         # Role resolution (ADMIN_EMAIL)
│       ├── scoring.ts       # XP, streaks, level progression calculation
│       ├── session.ts       # Opaque cookie sessions & Web Crypto tokens
│       └── storage.ts       # Unified R2 / local filesystem storage abstraction
├── tests/                   # 21 Vitest test suites (123+ unit & integration tests)
├── next.config.ts           # Next.js configuration (CORS headers, 12MB body limit)
├── open-next.config.ts      # OpenNext Cloudflare Workers adapter configuration
├── package.json             # Scripts and dependencies
└── wrangler.jsonc           # Wrangler Worker, D1, and R2 resource declarations
```

---

## 3. Essential Commands Cheat-Sheet

| Task | Command | Notes |
|---|---|---|
| **Start Dev Server** | `pnpm dev` | Runs predev (content + auto-version) then `next dev -p 3000` |
| **Compile Content** | `pnpm content` | Recompiles `content/*.json` into `src/content/bundle.json` |
| **Type Check** | `pnpm typecheck` | `tsc --noEmit` (must exit 0) |
| **Lint** | `pnpm lint --max-warnings=0` | Runs ESLint with promise-safety rules |
| **Unit/Integration Tests** | `pnpm test` | Runs 21 test suites in Vitest |
| **E2E Tests** | `pnpm test:e2e` | Runs Playwright browser tests |
| **Verify Readiness** | `pnpm verify` | Checks query exports, bindings, zero native imports |
| **Verify Worker Bundle** | `pnpm verify:bundle` | Scans `.open-next` for native addons and S3 SDK |
| **Migrate Local SQLite** | `pnpm db:migrate:local` | Applies `migrations/*.sql` to local `pyquest.db` |
| **Migrate Remote D1** | `pnpm db:migrate:d1` | Applies `migrations/*.sql` to remote Cloudflare D1 |
| **Seed Local Database** | `ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm seed` | Creates admin & initial course state |
| **Seed Remote D1** | `ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm seed:d1` | Seeds remote D1 via Wrangler |
| **Build for Cloudflare** | `pnpm build:cf` | Cleans build and runs `opennextjs-cloudflare build` |
| **Preview Cloudflare Worker** | `pnpm preview:cf` | Builds and runs locally in `wrangler dev` |
| **Deploy to Cloudflare** | `pnpm deploy:cf` | Runs verify, preflight, build, and deploy |

---

## 4. Workflows & Patterns for Agents

### 4.1 Adding or Modifying a Database Table or Column
1. **Never edit existing migration files** that have been applied. Create a new sequential migration file in `migrations/`:
   `migrations/0007_your_feature.sql`
2. **Update `src/db/schema.ts`**:
   Add the Drizzle schema definition using `sqliteTable`, `integer`, `text`, `index`, `uniqueIndex`.
3. **Update `src/lib/queries.ts`**:
   Implement type-safe async query functions using `getDb()`, `rowsWritten()`, `insertedRowId()`, or `runAtomic()`.
4. **Update or add tests** in `tests/`:
   Verify both SQLite local behavior and schema migration consistency.
5. **Run validation**:
   `pnpm typecheck && pnpm lint --max-warnings=0 && pnpm test`

### 4.2 Adding a Server Action
1. Place the action in `src/app/actions/<domain>.ts`.
2. Add `"use server";` at top.
3. Authenticate with `requireUser()` or `requireAdmin()` from `src/lib/session.ts`.
4. Validate input with Zod (`z.object({...}).safeParse(...)`).
5. Execute queries from `src/lib/queries.ts`.
6. Call `revalidatePath(...)` if relevant pages need cache invalidation.

### 4.3 Writing UI Components (React 19 & Next 16 Rules)
1. **No synchronous `setState` inside `useEffect`**:
   React 19 flags cascading renders (`react-hooks/set-state-in-effect`).
   - If adjusting state on prop/pathname change, adjust state during render (compare prev vs current).
   - If detecting client hydration / mounting, use:
     ```tsx
     const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
     ```
   - If reading external state asynchronously, schedule with `requestAnimationFrame` or `setTimeout(..., 0)`.
2. **Use Design System & Radix primitives**:
   Reuse components from `src/components/ui/` (button, card, dialog, table, badge, etc.).
3. **Support Dark and Light Modes**:
   Use Tailwind classes (`bg-card`, `text-foreground`, `border-border`, `bg-muted`).
4. **Accurate Page Loading Skeletons & Navigation Progress**:
   - Navigation transitions provide instant visual feedback via the 0ms top progress bar (`src/components/navigation-progress.tsx`).
   - Page loading skeletons (`loading.tsx`) must **accurately mirror the specific page's actual visual structure** (e.g., storage meter + uploader + files table for `/files`; Leitner card + stat cards for `/review`; telemetry stat grid + charts for `/admin`). Never use a generic one-size-fits-all card grid for pages with distinct layouts.
5. **Button Consistency & Design System Tokens**:
   - All interactive triggers must use `<Button>` or `<ButtonLink>` from `src/components/ui.tsx`. Never use raw `<button>` elements with ad-hoc styling.
   - Confirmation modal cancel buttons must always use `variant="ghost"`.
   - Active counter badges must use `text-primary-fg bg-primary-fg/20 font-bold` for high contrast across themes.
   - Primary "Start free" call-to-action buttons must maintain the `pulse-ring` halo effect.
   - The Certificate link is omitted from the global footer and preserved in the course completion flow and learner menus.

### 4.4 Managing Content
1. Course content lives in `content/*.json` (`m1.json` through `m6.json`, `quizzes/`, `reference/`, `cheatsheets.json`).
2. After modifying any file in `content/`, run:
   ```bash
   pnpm content
   ```
3. This regenerates `src/content/bundle.json` and updates `src/content/index.ts`.
4. Run `pnpm test` (specifically `tests/practice-content.test.ts`) to verify schema integrity.

---

## 5. Agent Verification Checklist Before Finishing Any Task

Before completing your turn or declaring work done, run and confirm:
```bash
pnpm typecheck
pnpm lint --max-warnings=0
pnpm test
pnpm verify
```
All four checks MUST pass with exit code 0. If any check fails, resolve the issue immediately.

