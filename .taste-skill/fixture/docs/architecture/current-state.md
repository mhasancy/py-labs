> Historical discovery/audit snapshot, preserved as evidence of earlier code. This file does not describe v1.7 configuration, current dependencies or current test results. Use the [current architecture](../ARCHITECTURE.md), [security implementation summary](../SECURITY_AUDIT_SUMMARY.md) and [testing evidence](../TESTING_EVIDENCE.md) for present decisions.

# PyLabs — Current State (Phase 0 Discovery)

> Produced by static inspection **plus** executed verification (install, typecheck, lint,
> unit tests, production build) of the uploaded `py-quest.zip` snapshot.
> No production behaviour was modified during this phase.

---

## 1. Technology inventory (versions **as resolved by the lockfile**, not as claimed)

| Layer | Package | Declared | Resolved | Note |
|---|---|---|---|---|
| Framework | `next` | `16.3.3` | 16.3.3 | App Router, Turbopack build |
| UI runtime | `react` / `react-dom` | `19.2.8` | 19.2.8 | |
| Language | `typescript` | `~6.0.3` | 6.0.3 | `strict: true` |
| Styling | `tailwindcss` | `^4` | 4.3.3 | v4, `@theme inline`, no JS config |
| ORM | `drizzle-orm` | `^0.45.2` | 0.45.2 | |
| Driver | `better-sqlite3` | `^12.11.1` | 12.11.1 | **native addon — cannot run on Workers** |
| Validation | `zod` | `^4.5.4` | 4.5.4 | |
| Password hash | `bcryptjs` | `^3.0.3` | 3.0.3 | pure JS (not native `bcrypt`) |
| JWT/JWKS | `jose` | `^6.2.10` | 6.2.10 | Google ID-token verification |
| Object storage | `@aws-sdk/client-s3` | `^3.1121.0` | 3.x | R2 over S3 API |
| UI primitives | `radix-ui` | `^1.6.7` | 1.x | single-package Radix |
| Charts | `recharts` | `^3.2.1` | 3.10.1 | admin only |
| CF tooling | `wrangler` | `^4.127.1` | 4.127.1 | |
| **CF adapter** | `@opennextjs/cloudflare` | **absent** | **absent** | see §7 R-01 |
| Tests | `vitest` / `@playwright/test` | `^4.1.11` / `^1.62.1` | 4.1.11 / 1.62.1 | |

Runtime target declared by `engines`: Node `>=20.11`. Sandbox verified on Node 22.23.2, pnpm 11.25.0.

**Scale**: ~28,800 LOC across `src`, `script`, `tests`. 69 components (55 marked `"use client"`),
105 exported query functions in a single 2,329-line `src/lib/queries.ts`, 20 Drizzle tables,
40 app routes, 15 Vitest files (90 tests), 11 Playwright specs.

---

## 2. High-level architecture and request/data flow

```
Browser
  │
  ├── Pyodide v314.0.5 (CPython 3.14 → WASM), lazily loaded from jsDelivr CDN.
  │   Learner code executes ENTIRELY client-side. No server ever runs learner code.
  │
  └── HTTP → Next.js 16 App Router (Node.js runtime)
        │
        ├── src/proxy.ts  ("proxy" = Next 16's renamed middleware)
        │     Cookie-PRESENCE-only gate on 8 protected path prefixes.
        │     Deliberately does not touch the DB. Not authoritative.
        │
        ├── Server Components (app/**/page.tsx)
        │     Call src/lib/queries.ts SYNCHRONOUSLY at render time.
        │
        ├── Server Actions (app/actions/{auth,admin,learn,files,feedback,theme}.ts)
        │     Zod-validate → authorize (requireUser / requireAdmin) → mutate → revalidatePath.
        │
        └── Route Handlers (app/api/{files/[id],online,auth/google,auth/google/callback})
              │
              ├── src/lib/queries.ts ── src/db/client.ts ── better-sqlite3 → LOCAL FILE
              └── src/lib/storage.ts ── S3 API → R2  OR  node:fs → local disk
```

**Content pipeline (build-time, not runtime)**: `script/content.mjs` reads `content/*.json`
(6 modules, 29 lessons, 290 quiz questions, 53 exercises, 171 reference entries, 124 cheat-sheet
rows) and emits `src/content/bundle.json` + typed accessors in `src/content/index.ts`. It is
wired as `predev`/`prebuild`. Verified working: content build succeeds and reports those counts.
Course content is therefore **static, versioned in git, and not in the database** — an important
and favourable fact for the D1 migration, because content needs no migration at all.

---

## 3. Route map (40 routes)

**Public / marketing**: `/`, `/course`, `/module/[id]`, `/lesson/[id]`, `/quiz/[lessonId]`,
`/quizzes`, `/practice`, `/practice/[moduleId]`, `/reference`, `/reference/[category]`,
`/reference/[category]/[id]`, `/cheatsheets`, `/cheatsheet/[id]`, `/flashcards`, `/playground`,
`/search`, `/leaderboard`, `/exam/module/[id]`, `/exam/final`, `/signin`, `/signup`, `/forgot`,
`/not-found`, `/robots.txt`, `/sitemap.xml`, `/icon`, `/icon.svg`, `/apple-icon`.

**Authenticated** (gated by `src/proxy.ts` cookie presence + authoritative server-side check):
`/dashboard`, `/account`, `/files`, `/notes`, `/saved`, `/review`, `/achievements`, `/certificate`.

**Admin** (`requireAdmin()`): `/admin`, `/admin/users/[id]`, `/admin/files`, `/admin/recovery`,
`/admin/feedback`.

**API**: `GET /api/files/[id]` (authorized download), `GET|POST /api/online` (heartbeat),
`GET /api/auth/google`, `GET /api/auth/google/callback`.

Build output confirms every route is `ƒ` (dynamic/server-rendered) except a handful of static
assets (`/icon`, `/robots.txt`, `/sitemap.xml`, `/apple-icon`). There is effectively **no static
generation and no caching** today — see the performance audit.

---

## 4. Data model summary (20 tables, `src/db/schema.ts`)

| Group | Tables |
|---|---|
| Identity | `users`, `sessions`, `oauth_accounts` |
| Learning | `lesson_progress`, `exercise_attempts`, `quiz_attempts`, `activity`, `review_items`, `achievements` |
| Learner content | `notes`, `bookmarks` |
| Drive | `files`, `file_shares` |
| Recovery | `recovery_codes`, `phone_verification_codes`, `security_questions`, `security_recovery_limits`, `admin_recovery_requests` |
| Misc | `feedback`, `online_heartbeats` |

Design notes observed:
- All timestamps are `INTEGER` epoch-ms. Consistent, and D1-safe.
- XP, streaks and leaderboard rank are **derived at read time** from append-only history, not
  stored. Scoring rules can change without a migration. This is a genuinely good decision.
- `users.email` is `NOT NULL UNIQUE`; accounts without a linked email carry a reserved
  placeholder `<username>@pylabs.local`. `lib/recovery.ts` excludes placeholders from sign-in.
- `users.username` is nullable at the column level, with uniqueness enforced by an index that is
  created **at runtime in `client.ts`** after a backfill, not in the DDL.
- Partial unique index on `users(phone) WHERE phone_verified_at IS NOT NULL` — many unverified
  numbers allowed, only one verified claimant. Correct.
- Foreign keys use `ON DELETE CASCADE` throughout and `PRAGMA foreign_keys = ON` is set.

**Schema is expressed twice**: as Drizzle table objects *and* as a hand-written `DDL` string
constant at `schema.ts:447`. There are no migration files; `drizzle-kit` is installed but unused.

---

## 5. Auth and authorization model

**Sessions** — opaque 32-byte token (`node:crypto` `randomBytes`, base64url) in an httpOnly,
`SameSite=Lax`, `Secure`-in-production cookie named `MahadiLabs_session`, backed by a `sessions`
row with a 30-day expiry. Server-side revocation works (deleting the row kills the cookie
immediately). `currentUser()` is wrapped in React `cache()` so one render pass hits the DB once.
This is a sound model and **should be preserved**.

**Passwords** — bcryptjs, cost 10, `hashSync`/`compareSync`. Empty hash (Google-only accounts) is
explicitly treated as "no password", not passed to bcrypt.

**Google OAuth** — implemented directly against Google's endpoints in `src/lib/google.ts`, with
PKCE S256, a `state` check, a `nonce` echoed in the ID token, and **real JWKS signature
verification via `jose`** (not a naive decode). This is correctly implemented and deliberately
avoids introducing a second session model. Optional: without credentials the button is not
rendered.

**Recovery** — four paths, all present and coherent: linked Google, verified phone + OTP
(6 digits, 10-min TTL, 5 attempts, codes stored SHA-256-hashed), security questions (with a
lockout table), and administrator-assisted reset. The admin-assisted flow is **browser-bound**:
approval grants the *requesting browser* (via a hashed token) a 24-hour window, so the
administrator never handles a secret code. Repeat requests face exponential cooldown
(1, 2, 4, 8 … minutes, capped at 24 h). This is a thoughtful design.

**Roles** — exactly one administrator, determined by `ADMIN_EMAIL` (`src/lib/roles.ts`), never by
order of arrival. `roleForNewAccount()` returns `admin` only for that address.

**Authorization placement** — verified by reading every action in `src/app/actions/`: each admin
mutation calls `requireAdmin()` first, each file mutation re-fetches the row and compares
`file.userId !== user.id`, and refusals return an identical message whether the row is missing or
merely not owned (no enumeration oracle). `GET /api/files/[id]` returns 404 for every refusal and
grants admins access **only** through an explicit share grant, not by role. This is better than
typical.

---

## 6. Current deployment model — **the central finding**

The brief describes the stack as "@opennextjs/cloudflare 1.20.4, Wrangler 4.x, D1 + R2 bindings".
**The code does not match that description.** Executed evidence:

1. `@opennextjs/cloudflare` is **not in `package.json` and not in `pnpm-lock.yaml`**
   (`grep -c opennextjs pnpm-lock.yaml` → `0`).
2. `open-next.config.ts` imports it anyway, so **`pnpm build` fails today**:
   ```
   open-next.config.ts(1,40): error TS2307: Cannot find module '@opennextjs/cloudflare'
   Failed to type check.  →  exit 1
   ```
   Removing that one file makes the build pass (verified), which proves the failure is the
   adapter's absence and not an application defect.
3. `deploy:cf` runs `wrangler pages deploy .next`. Publishing a raw `.next` directory as Pages
   static output does not produce a working Next.js server. This command cannot deploy this app.
4. `wrangler.jsonc` declares `pages_build_output_dir: ".next"`, a `DB` D1 binding and a `BUCKET`
   R2 binding — but **no code reads either binding**. `getD1Db()` in `src/db/client.ts` is
   exported and never imported anywhere (`grep -rn getD1Db src script` → one definition,
   zero call sites). The `BUCKET` binding is likewise unused; `storage.ts` reaches R2 over the
   S3 HTTP API with access keys instead.
5. `compatibility_date` is `2024-09-23` — roughly two years stale.
6. `src/db/client.ts` opens `better-sqlite3` **at module scope, unconditionally**, on the first
   import. `better-sqlite3` is a native Node addon; it cannot load in workerd under any
   compatibility flag. The D1-over-HTTP adapter that exists (`src/lib/cloudflare-d1.ts`) is
   well-written but orphaned.

**Conclusion**: PyLabs today is a **Node.js server application** that runs correctly under
`next start` and stores data in a local SQLite file, with optional R2 for uploads. It is not
currently deployable to Cloudflare Workers, and the D1 path has never been exercised by the
application. This is the single largest gap between the stated target and reality, and it drives
the whole plan.

---

## 7. Key risks, assumptions and unknowns

| ID | Risk | Evidence | Impact |
|---|---|---|---|
| **R-01** | Build is broken on a clean checkout | `pnpm build` → exit 1, TS2307 | Nothing ships until fixed |
| **R-02** | **Live secrets shipped in the ZIP** | `.env.local` contains a real Google OAuth client secret, R2 access key + secret, and a Cloudflare D1 API token | Credential compromise. Must be rotated — see below |
| **R-03** | Sync data layer vs async D1 | 105 sync query fns; D1 is async-only | Largest migration cost |
| **R-04** | `better-sqlite3` at module scope | `src/db/client.ts` | Hard blocker for workerd |
| **R-05** | Runtime DDL + backfill on every boot | `client.ts` `open()`/`addMissingColumns()` | Not viable on D1; needs real migrations |
| **R-06** | SQL string interpolation | `src/app/api/online/route.ts:24` builds an `INSERT` by concatenating a request-supplied token into `sqlite.exec()` | Injection surface (partially blunted by a 64-char slice and quote-doubling, but the pattern is unsafe and unauthenticated) |
| **R-07** | No rate limiting on sign-in | `signIn()` in `actions/auth.ts` has none | Credential stuffing / brute force |
| **R-08** | No CSP | `next.config.ts` sets 3 headers; no `Content-Security-Policy` | XSS blast radius, given ~19 `dangerouslySetInnerHTML` sites |
| **R-09** | Databases committed in the ZIP | `pylabs.db`, `e2e.db` (+ WAL/SHM), ~2.2 MB | Possible real learner data in an artifact |
| **R-10** | Lint fails | 17 errors / 12 warnings | CI cannot gate on it today |
| **R-11** | Stale compat date | `2024-09-23` | Misses two years of workerd fixes |
| **R-12** | No CI | no `.github/workflows` | Regressions ship silently |

**Assumptions I am making explicit rather than inventing around:**
- The `.env.local` values are real and now **must be treated as compromised**. I have excluded
  that file from the working tree and will exclude it from the deliverable, but exclusion is not
  rotation. Rotation is a manual action only the account owner can perform.
- `pylabs.db` may contain real learner rows. I have excluded it and will not migrate it without
  explicit instruction.
- The 19 `dangerouslySetInnerHTML` sites render **first-party course content** from
  `content/*.json`, which is authored and version-controlled — not learner input. I verified the
  call sites: they render lesson HTML, quiz stems, reference descriptions and cheat-sheet notes.
  This is therefore *lower* risk than it looks, but it is exactly why a CSP is worth having as
  defence in depth.

**Unknowns requiring your input** (I will not guess these):
- Current hosting (`{{CURRENT_HOSTING_OR_UNKNOWN}}` was left as a placeholder).
- Cloudflare environment names for dev/staging/prod (placeholders).
- Whether existing production learner data must be migrated into D1, or whether D1 starts empty.
- Whether the deployment target is your own Cloudflare account or a managed one.

---

## 8. Cloudflare D1/R2 compatibility assessment

**Compatible as-is (no adaptation needed)**
- The Drizzle *schema* itself. All 20 tables use SQLite types D1 supports: `INTEGER` PKs with
  `AUTOINCREMENT`, `TEXT`, epoch-ms integers, `ON DELETE CASCADE`, partial and unique indexes.
- Course content — static JSON compiled at build time, never touches the database.
- Session model — an opaque token in a table is exactly as workable on D1 as on SQLite.
- `jose` (Web Crypto based) and `zod` run in workerd unchanged.
- The scoring/review/achievements logic is pure and dependency-free.

**Needs adaptation**
- **Every data-access call must become `async`.** 105 query functions and ~38 importing modules.
  This is mechanical but broad, and it is the real cost of this migration.
- `src/db/client.ts` must stop opening `better-sqlite3` at import time and instead resolve a
  `DB` binding per request (`getCloudflareContext()`), with the Node/SQLite path kept only for
  local dev, tests and seeding.
- Runtime `CREATE TABLE IF NOT EXISTS` + `ALTER TABLE` + backfill must become ordered D1
  migration files. D1 has no place for boot-time DDL.
- `sqlite.transaction()` (`queries.ts:381`) has no D1 equivalent; D1 offers `batch()` for
  atomic statement groups. Two sites need rework.
- `bcryptjs` is pure JS and *will* run in workerd, but cost-10 bcrypt is ~50–100 ms of pure CPU.
  Workers' CPU limit makes this the single most likely runtime failure. PBKDF2 via Web Crypto is
  the boring, supported alternative — but changing it is an **auth change affecting every stored
  password**, so it needs your explicit approval and a dual-verify migration strategy.
- `src/lib/storage.ts` uses `node:fs`/`node:path` and lazy `require()` of the AWS SDK. On Workers
  it should use the native `BUCKET` R2 binding — which also removes the S3 access keys entirely.
- `src/app/api/online/route.ts` writes on every heartbeat from every tab. On D1 that is a
  write-amplification and cost problem, independent of the injection issue.

**Verified-good news**: only `src/lib/storage.ts` imports `node:fs`/`node:path` in the whole of
`src`. `node:crypto` appears in 5 files and maps cleanly onto Web Crypto. The Node-API surface to
remove is genuinely small.

---

## 9. Baseline verification actually executed

| Command | Result | Notes |
|---|---|---|
| `pnpm install --frozen-lockfile` | ✅ pass | 21.1 s, lockfile honoured |
| `node script/content.mjs` | ✅ pass | 6 modules · 29 lessons · 290 questions · 53 exercises · 171 reference · 124 cheat-sheet rows |
| `pnpm exec tsc --noEmit` | ❌ **fail** | TS2307, `open-next.config.ts` |
| `pnpm lint` | ❌ **fail** | 17 errors, 12 warnings |
| `pnpm test` (Vitest) | ✅ **pass** | **90/90 tests, 15 files, 13.3 s** |
| `pnpm build` | ❌ **fail** | same TS2307 |
| `pnpm build` (adapter file removed) | ✅ pass | 40 routes compiled in ~22 s — proves the app is sound |
| `pnpm test:e2e` | ⏸ not yet run | needs browser download + prod server; deferred to Phase 2 |
| `pnpm test:cf` / `test:r2` / `test:d1` | ⏸ not run | require live credentials, which I will not supply or invent |

**The headline**: the application logic is in good shape — 90/90 tests green and a clean
40-route production compile. The failures are confined to the Cloudflare adapter layer, which was
declared but never actually installed or wired.
