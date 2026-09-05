# PyLabs / PyQuest — Documentation Portal

Welcome to the PyLabs complete engineering and operational documentation. This portal indexes all technical guides, architectural specifications, runbooks, and audit findings for the project.

---

## Quick Navigation

```
                                  ┌─────────────────────────────┐
                                  │   PyLabs Documentation      │
                                  └──────────────┬──────────────┘
                                                 │
         ┌───────────────────┬───────────────────┼───────────────────┬───────────────────┐
         ▼                   ▼                   ▼                   ▼                   ▼
  [Architecture]       [Data Layer]        [Storage & R2]       [Auth & Sec]        [Learning]
  Architecture.md     Database.md         Storage.md          Auth.md             Content.md
```

### Core Technical Manuals

1. **[Architecture & Runtime Blueprint](ARCHITECTURE.md)**
   * High-level system architecture, OpenNext on Cloudflare Workers (`workerd`).
   * Dual runtime design: Cloudflare D1/R2 bindings vs local Node/SQLite/filesystem.
   * End-to-end request lifecycle, Server Actions, route handlers, and client-side Pyodide WASM execution.

2. **[Database & Migration Guide](DATABASE_AND_MIGRATIONS.md)**
   * Drizzle ORM schema dictionary (20+ tables).
   * Portable data layer (`src/db/client.ts` and `src/lib/queries.ts`).
   * Atomic operations with `runAtomic()` (`db.batch()` on D1 vs `BEGIN/COMMIT` on SQLite).
   * Authoring ordered migrations (`migrations/*.sql`).
   * Legacy SQLite data import and verification tools.

3. **[Object Storage & R2 Manual](STORAGE_AND_R2.md)**
   * Native R2 `BUCKET` binding and local disk fallback (`src/lib/storage.ts`).
   * Monthly budget ceilings (9.8 GB upload ceiling, 900,000 Class A operations).
   * Rate limiting (30 uploads/hour) and emergency kill switch (`STORAGE_PAUSED="true"`).
   * Stored XSS defense via strict `Content-Disposition: attachment` downloads.

4. **[Authentication & Security Specification](AUTHENTICATION_AND_SECURITY.md)**
   * Opaque Web Crypto session tokens with `httpOnly`, `SameSite=Lax` cookies.
   * PBKDF2-SHA256 password hashing and lazy bcrypt dual verification.
   * Google OAuth integration.
   * 3-Tier Account Recovery: SMS OTP, Security Questions, and Admin Reset Grants.
   * RBAC and strict single-operator enforcement via `ADMIN_EMAIL`.
   * HTTP Security headers and sandboxed iframe CORS policies.

5. **[Content & Learning Engine Specification](CONTENT_AND_LEARNING_ENGINE.md)**
   * Course content compiler pipeline (`script/content.mjs` → `bundle.json`).
   * Browser-side Pyodide CPython 3.14 WebAssembly execution.
   * Spaced-repetition review system (Leitner interval ladder).
   * Quiz runner, exercise test harnesses, streak tracking, XP calculations, and certificates.

6. **[Developer & Contributor Guide](DEVELOPER_GUIDE.md)**
   * Local environment setup (Node 22, pnpm 11, Python 3).
   * Coding standards, React 19 state synchronization rules, and strict TypeScript/ESLint policies.
   * Running unit/integration tests with Vitest and E2E tests with Playwright.
   * Full automated verification pipeline (`typecheck`, `lint`, `test`, `verify`).

---

## Operational Runbooks & Reports

* **[Cloudflare Deployment Runbook](CLOUDFLARE_DEPLOYMENT.md)**: Step-by-step instructions for resource creation, D1 migrations, remote seeding, and OpenNext deployment.
* **[Legacy Data Import Runbook](DATA_IMPORT.md)**: Safe data rehearsal and migration from legacy SQLite databases into D1.
* **[Production Readiness Report](READINESS_REPORT.md)**: Pre-deployment sign-off criteria and operator checklists.
* **[Verification Report](VERIFICATION_REPORT.md)**: Automated test, lint, typecheck, and bundle scan evidence.
* **[Decision Log](decision-log.md)**: Chronological record of architectural decisions (D-01 through D-13).

---

## AI Agent & Automation Instructions

* **[AGENTS.md](../AGENTS.md)**: Authoritative developer instructions, invariants, and guidelines for AI coding assistants.
* **[CLAUDE.md](../CLAUDE.md)**: Quick reference cheat-sheet for Claude Code and related tools.
* **[MANIFEST.md](../MANIFEST.md)**: Production runtime components, operator tooling, and intentionally absent elements.
