# PyLabs (PyQuest)

> **Production-Ready Interactive Python Learning Platform on Cloudflare Workers**
> Built with Next.js 16 App Router, React 19, Tailwind CSS v4, Drizzle ORM, and client-side Pyodide WebAssembly. Targets Cloudflare Workers (`workerd`) via OpenNext with native D1 (`DB`) and R2 (`BUCKET`) bindings, featuring a complete zero-config SQLite and local filesystem fallback.

---

## 📚 Complete Documentation Suite

Comprehensive engineering documentation and operational runbooks are located in **[`docs/`](docs/INDEX.md)**:

* **[Documentation Portal (`docs/INDEX.md`)](docs/INDEX.md)** — Master index and navigation hub.
* **[Architecture & Runtime Blueprint (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)** — Dual runtime design (workerd vs Node), request lifecycles, and edge constraints.
* **[Database & Migrations Guide (`docs/DATABASE_AND_MIGRATIONS.md`)](docs/DATABASE_AND_MIGRATIONS.md)** — Drizzle schema dictionary (20+ tables), D1 vs SQLite abstraction, and migration runbook.
* **[Object Storage & R2 Manual (`docs/STORAGE_AND_R2.md`)](docs/STORAGE_AND_R2.md)** — R2 bucket bindings, monthly quotas (9.8 GB ceiling, 900k Class A ops), and attachment-only XSS defense.
* **[Authentication & Security Specification (`docs/AUTHENTICATION_AND_SECURITY.md`)](docs/AUTHENTICATION_AND_SECURITY.md)** — Web Crypto PBKDF2 hashing, opaque cookie sessions, Google OAuth, and 3-tier recovery.
* **[Content & Learning Engine (`docs/CONTENT_AND_LEARNING_ENGINE.md`)](docs/CONTENT_AND_LEARNING_ENGINE.md)** — JSON curriculum compiler, browser-side Pyodide execution, and Leitner spaced repetition.
* **[Developer & Contributor Guide (`docs/DEVELOPER_GUIDE.md`)](docs/DEVELOPER_GUIDE.md)** — Local setup, React 19 state guidelines, testing, and deployment commands.
* **[Cloudflare Deployment Runbook (`docs/CLOUDFLARE_DEPLOYMENT.md`)](docs/CLOUDFLARE_DEPLOYMENT.md)** — Step-by-step production deployment guide.
* **[Legacy Data Import Runbook (`docs/DATA_IMPORT.md`)](docs/DATA_IMPORT.md)** — SQLite import rehearsal and migration tools.

### 🤖 For AI Coding Assistants (Agents)
Before modifying code in this repository, **all AI agents must read [AGENTS.md](AGENTS.md)** for mandatory architectural invariants, isolation rules, and command checklists.

---

## Runtime Architecture

| Concern | Cloudflare Production (`workerd`) | Local Development (Node.js) |
| --- | --- | --- |
| **Application** | OpenNext Worker (`.open-next/worker.js`) | Next.js Dev Server (`next dev -p 3000`) |
| **Database** | Native D1 binding `env.DB` | Lazy `better-sqlite3` (`pyquest.db`) |
| **Object Storage** | Native R2 binding `env.BUCKET` | Local directory (`storage/uploads`) |
| **Passwords** | Web Crypto PBKDF2-SHA256 | Web Crypto PBKDF2-SHA256 |
| **Legacy Passwords** | bcrypt verified lazily, then upgraded | same |
| **Python Execution** | Client-side Pyodide WASM in browser tab | Client-side Pyodide WASM in browser tab |

The application performs **no schema DDL at boot**. `migrations/` is the sole schema source of truth. The production Worker requires no D1 API tokens, R2 access keys, or external S3 SDKs.

---

## Local Setup

**Requirements**: Node `>=20.11` (Node 22 recommended), `pnpm 11`, and Python 3 (for curriculum verifiers).

```bash
# 1. Install dependencies
pnpm install --frozen-lockfile

# 2. Configure environment
cp .env.example .env.local

# 3. Apply schema migrations to local SQLite
pnpm db:migrate:local

# 4. Seed database with initial admin account
ADMIN_EMAIL=mahadi.gphis@gmail.com ADMIN_PASSWORD='strongPass1@' pnpm seed

# 5. (Optional) Seed multi-tier test personas for full feature preview
pnpm seed:learners

# 6. Start dev server
pnpm dev
```

### Feature Highlights (v1.4.0)

* **Verified Course Certificates (`/certificate`)**: Automatically generated certificates with unique verification IDs, PDF/print exports, and direct discovery links across all platform views.
* **Drive File Sharing (`/files`)**: Interactive modal dialog for sharing Python scripts with other learners by `@username` or ID, collaborator management, and one-click revoke.
* **Practice Solution Warning Guard**: Modal confirmation preventing accidental XP loss when viewing official exercise solutions.
* **In-App Notification Center**: Popover notification bell with in-place detail view modal and dedicated `/notifications` management feed.
* **Drive Workspace Rebalance & UI Polish**: 45%/55% storage layout, click-anywhere dropzone, uniform navigation micro-interactions, and synchronized tooltips.

---

## Verification & Quality Assurance

Run the automated 4-tier verification suite before submitting changes or deploying:

```bash
pnpm typecheck               # TypeScript strict typecheck (tsc --noEmit)
pnpm lint --max-warnings=0   # Strict Promise-safety linting (no floating/misused promises)
pnpm test                    # 21 test suites (123+ unit & integration tests in Vitest)
pnpm verify                  # Production readiness structural scan
```

---

## Cloudflare Deployment

Follow the full runbook in [docs/CLOUDFLARE_DEPLOYMENT.md](docs/CLOUDFLARE_DEPLOYMENT.md):

```bash
# 1. Apply schema migrations to Cloudflare D1
pnpm db:migrate:d1

# 2. Preflight verification, clean build, and deployment
pnpm deploy:cf
```

---

## Important Security Notes

* **Credential Secrets**: Store secrets using `wrangler secret put ADMIN_EMAIL`, `wrangler secret put GOOGLE_CLIENT_SECRET`, etc. Never commit sensitive keys to source control.
* **XSS Defense**: Uploaded HTML, XHTML, and SVG files are always served with `Content-Disposition: attachment` to prevent Stored XSS attacks.
* **No Write Polling**: The ephemeral `/api/online` route and `online_heartbeats` table were permanently eliminated to protect metered Cloudflare D1 write quotas.
* **Storage Protection**: Monthly R2 uploads are capped at 9.8 GB and 900,000 Class A operations. The global upload switch can be immediately toggled off with `STORAGE_PAUSED=true`.

See [docs/READINESS_REPORT.md](docs/READINESS_REPORT.md) and [MANIFEST.md](MANIFEST.md) for production readiness evidence.

