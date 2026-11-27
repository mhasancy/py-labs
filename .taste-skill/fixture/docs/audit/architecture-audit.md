> Historical discovery/audit snapshot, preserved as evidence of earlier code. This file does not describe v1.7 configuration, current dependencies or current test results. Use the [current architecture](../ARCHITECTURE.md), [security implementation summary](../SECURITY_AUDIT_SUMMARY.md) and [testing evidence](../TESTING_EVIDENCE.md) for present decisions.

# Architecture Audit — PyLabs

Every finding below cites a file path or an executed command. Issues are ordered by severity.

Format: **ID · Category · Severity · Evidence · Why it matters · Fix · Effort · Breaking risk · Validation**

---

## Critical

### ARC-01 · Deployment · Critical
**Evidence** — `open-next.config.ts:1` imports `@opennextjs/cloudflare`; the package is absent from
`package.json` and from `pnpm-lock.yaml` (`grep -c opennextjs pnpm-lock.yaml` → `0`).
Executed: `pnpm build` → `TS2307: Cannot find module '@opennextjs/cloudflare'` → exit 1.

**Why it matters** — A clean checkout cannot build. CI cannot gate. No release is possible. This is
not a latent risk; it is a present outage of the build pipeline. The project's own README and the
task brief both describe an adapter that was never installed.

**Fix** — Install `@opennextjs/cloudflare` at a current stable version and give it a real
configuration, or delete the file if Workers is not the target. Given the stated goal, install it.

**Effort** Small · **Breaking risk** None · **Validation** `pnpm exec tsc --noEmit` and `pnpm build` exit 0.

---

### ARC-02 · Architecture / Deployment · Critical
**Evidence** — `src/db/client.ts:88` executes `const cache = (globalCache.__MahadiLabs ??= open())`
at **module scope**. `open()` calls `new Database(file)` from `better-sqlite3`, a native Node addon.

**Why it matters** — `better-sqlite3` is compiled C++. workerd cannot load native addons under any
compatibility flag. The moment any module imports `@/db/client` — which is every page and every
action — the Worker fails at startup. This makes the Cloudflare target unreachable regardless of
what `wrangler.jsonc` declares.

**Fix** — Invert the dependency: `client.ts` becomes a resolver that returns a Drizzle instance
bound either to a D1 binding (Workers) or to better-sqlite3 (local dev / Vitest / seed scripts),
chosen at call time, never at import time. `better-sqlite3` must be a `devDependency` and must be
unreachable from any Worker code path.

**Effort** Medium · **Breaking risk** Medium (touches every data path) · **Validation** A workerd
preview boots and serves `/`; `grep` proves no Worker-reachable import of `better-sqlite3`.

---

### ARC-03 · Architecture / Database · Critical
**Evidence** — `src/lib/queries.ts` exports **105 synchronous functions**
(`grep -c "^export function"` → 105; `"^export async function"` → 0), all built on
better-sqlite3's sync `.get()` / `.all()` / `.run()`. Consumed synchronously by 38 modules
(`grep -rn 'from "@/lib/queries"' src | wc -l` → 38), including server components that call them
directly inside JSX render.

**Why it matters** — D1's API is asynchronous only. There is no sync escape hatch in workerd. Every
one of those 105 functions and every one of their call sites must become async. This is the single
largest work item in the migration and the one most likely to introduce regressions, because a
missed `await` in TypeScript often type-checks (a `Promise` is truthy) and then fails at runtime
with wrong data rather than an error.

**Fix** — Convert `queries.ts` to async, then propagate `await` to all call sites. Rely on
`tsc --noEmit` plus a lint rule (`@typescript-eslint/no-floating-promises`,
`no-misused-promises`) to make missed awaits a compile-time error rather than a silent bug.
Split the 2,329-line module into domain files while doing so, since every line is being touched
anyway.

**Effort** Large · **Breaking risk** High · **Validation** Typecheck with strict promise lint rules;
full Vitest suite; E2E smoke of every critical workflow.

---

### ARC-04 · Database · Critical
**Evidence** — `src/db/client.ts` `open()` runs `sqlite.exec(DDL)` (a `CREATE TABLE IF NOT EXISTS`
blob at `src/db/schema.ts:447`) then `addMissingColumns()`, which issues `PRAGMA table_info`,
conditional `ALTER TABLE`, a username backfill, two `CREATE UNIQUE INDEX` statements and two
`UPDATE` statements — **on every process boot**. `drizzle-kit` is installed but there is no
`migrations/` directory and no migration has ever been generated.

**Why it matters** — Three compounding problems. (a) Schema is defined twice — as Drizzle objects
and as a hand-written DDL string — so they can silently diverge. (b) Boot-time DDL is impossible on
D1: there is no "boot", and a cold Worker must not attempt schema changes on a shared database.
(c) There is no ordered, reviewable, replayable migration history, so no way to promote a schema
change through dev → staging → prod, and no way to roll one back.

**Fix** — Generate real, numbered D1 migration files as the single source of truth. Remove all
runtime DDL from the request path. Keep an equivalent bootstrap **only** for Vitest's throwaway
databases, driven by the same migration files so the two cannot diverge.

**Effort** Medium · **Breaking risk** Medium (this is the destructive-migration boundary —
requires approval) · **Validation** Apply migrations to a fresh local D1, assert schema equality
against the current SQLite schema, run the suite.

---

## High

### ARC-05 · Architecture · High
**Evidence** — `src/lib/queries.ts` is 2,329 lines and 105 exports spanning users, sessions,
progress, quizzes, notes, bookmarks, review, achievements, files, shares, recovery, admin, storage
accounting and leaderboard. It imports from `@/lib/storage`, `@/lib/review`, `@/lib/achievements`,
`@/lib/recovery`, `@/lib/roles`, `@/lib/scoring` and `@/content`.

**Why it matters** — Every feature touches one file, so every change risks every feature and merge
conflicts are constant. It also inverts a boundary: a *data-access* module imports *business
policy* (`storage.ts` quota constants, `achievements.ts` rules), meaning persistence and domain
rules cannot be tested or changed independently.

**Fix** — Split by domain into `src/server/data/{users,progress,quizzes,files,recovery,admin}.ts`
with a shared `db` accessor. Move policy constants out of the data layer. Do this **during** the
async conversion (ARC-03), not as a separate pass, to avoid touching every line twice.

**Effort** Medium · **Breaking risk** Low (mechanical, import-only) · **Validation** Typecheck + suite.

---

### ARC-06 · Database / Performance · High
**Evidence** — `adminUsers(search)` at `src/lib/queries.ts` calls `leaderboard(10_000)`, which runs
`LEADERBOARD_SQL` — a multi-join aggregate over `users`, `lesson_progress`, `exercise_attempts` and
`quiz_attempts` with a correlated subquery — then **sorts the entire result set in JavaScript**,
then `db.select().from(users)` **unbounded**, then filters by search term **in JavaScript**.
`leaderboard()` itself sorts in JS and `.slice(0, limit)` after fetching every active user.

**Why it matters** — On D1 this is the most expensive query in the app and it runs on every load of
`/admin`. D1 bills and rate-limits on rows read. With a few thousand learners this will exceed
Workers' CPU budget and D1's row-read limits, and the failure mode is a 500 on the admin console —
precisely when an operator needs it. Filtering in JS also means the search box reads the whole
table on every keystroke-submitted query.

**Fix** — Push `ORDER BY`, `WHERE` (search) and `LIMIT`/`OFFSET` into SQL. Paginate `/admin`.
Add covering indexes for the sort/filter columns. Consider a periodically-refreshed leaderboard
snapshot table rather than recomputing the aggregate on every request.

**Effort** Medium · **Breaking risk** Low · **Validation** Compare query output before/after on a
seeded dataset; assert bounded row counts.

---

### ARC-07 · Database · High
**Evidence** — `src/lib/queries.ts:381` uses `sqlite.transaction(() => { ... })` to replace a
user's security questions (delete-then-insert). `src/app/actions/files.ts` performs
`insertFile()` after `putObject()` with no atomicity between the two.

**Why it matters** — D1 has no interactive transaction API; `sqlite.transaction()` will not exist.
The security-questions replacement is genuinely multi-step: an interruption between DELETE and
INSERT leaves an account with **no** security questions, silently removing a recovery method. The
upload path can leave an R2 object with no database row (orphaned bytes) or, worse, a row whose
object failed to write.

**Fix** — Use D1 `batch()` for the delete+insert pair, which D1 applies atomically. For uploads,
write the object first and the row second (current order is correct), and add a reconciliation
sweep for orphaned objects.

**Effort** Small · **Breaking risk** Low · **Validation** Unit test asserting questions are never
observably empty mid-replacement; orphan-sweep test.

---

### ARC-08 · Architecture · High
**Evidence** — `src/db/client.ts:18` defines and exports `getD1Db()`. `grep -rn "getD1Db" src script`
returns exactly one hit: the definition. `src/lib/cloudflare-d1.ts` (162 lines) implements a full
D1-over-HTTP Drizzle proxy. `wrangler.jsonc` declares `DB` and `BUCKET` bindings. **None of it is
reachable from the running application.**

**Why it matters** — This is the most dangerous kind of dead code: it makes the repository *look*
D1-ready to a reader (and to the README and the task brief), while every request actually hits a
local SQLite file. It has never been exercised, so its correctness is unknown. Anyone reasoning
about production behaviour from this code will reason wrongly.

**Fix** — Delete `src/lib/cloudflare-d1.ts` and `getD1Db()` once native bindings are wired. The
HTTP proxy is the wrong mechanism anyway: the brief explicitly requires direct Worker bindings, not
REST calls. Keep an HTTP path only for *offline scripts* (seeding a remote D1 from a laptop), and
only if we still need one after switching seeding to `wrangler d1 execute`.

**Effort** Small · **Breaking risk** None (proven unreachable) · **Validation** `grep` for imports;
typecheck; suite.

---

### ARC-09 · Reliability · High
**Evidence** — `requireUser()` / `requireAdmin()` in `src/lib/session.ts` throw bare
`new Error("UNAUTHENTICATED")` / `"FORBIDDEN"`. There is no `error.tsx` boundary
(`find src/app -name 'error.tsx'` → none) and no `global-error.tsx`.

**Why it matters** — An unauthenticated call to a server action surfaces as a generic
framework error, not a redirect to sign-in. In production Next masks the message, so the learner
sees a blank error screen with no path forward; in development the raw message leaks. There is no
distinction between "you must sign in" (recoverable, redirect) and "something broke" (log it).

**Fix** — Introduce typed domain errors (`UnauthenticatedError`, `ForbiddenError`, `NotFoundError`),
map them centrally to redirect/403/404, and add `error.tsx` + `global-error.tsx` boundaries with a
safe, useful message.

**Effort** Small · **Breaking risk** Low · **Validation** E2E: hitting a protected action while
signed out redirects to `/signin` rather than erroring.

---

## Medium

### ARC-10 · Architecture · Medium
**Evidence** — `src/proxy.ts` hard-codes `SESSION_COOKIE = "MahadiLabs_session"`; `src/lib/session.ts`
independently declares the same literal. `src/lib/auth-navigation.ts` hard-codes
`APP_ORIGIN = "https://pylabs.local"`. `src/lib/recovery.ts` hard-codes
`PLACEHOLDER_EMAIL_SUFFIX = "@pylabs.local"` while `src/db/schema.ts` comments describe it as
`@MahadiLabs.local`. `src/lib/roles.ts` hard-codes `DEFAULT_ADMIN_EMAIL = "mhasancy@gmail.com"`
(a real personal address, also present in `playwright.config.ts` and `tests/e2e/helpers.ts`).

**Why it matters** — Duplicated constants drift; the schema comment already disagrees with the code.
A real personal email baked in as a default is a privacy and correctness problem: any deployment
that forgets `ADMIN_EMAIL` silently designates that person's address as the administrator.

**Fix** — Single `src/lib/constants.ts`. Require `ADMIN_EMAIL` explicitly in production and fail
fast if unset, rather than defaulting to anyone's real address.

**Effort** Small · **Breaking risk** Low (behaviour change: missing `ADMIN_EMAIL` now errors —
intentional, and safer) · **Validation** Unit test on the config loader.

---

### ARC-11 · Architecture · Medium
**Evidence** — 55 of 69 components carry `"use client"`
(`grep -rl '"use client"' src/components src/app | wc -l` → 55). `src/components/ui.tsx` exists
alongside a `src/components/ui/` directory of 24 files — two parallel UI kits.

**Why it matters** — Client components ship JavaScript. Several are client-side only to attach a
trivial handler and could be server components with a small client island. The duplicate `ui.tsx`
vs `ui/` split means contributors cannot tell which kit is canonical, and both get bundled.

**Fix** — Audit the 55 and demote those that need no interactivity. Consolidate on `src/components/ui/`
and remove `ui.tsx` **only after** proving each export is unused or re-pointing its consumers.

**Effort** Medium · **Breaking risk** Low · **Validation** Bundle-size comparison; visual E2E.

---

### ARC-12 · Reliability · Medium
**Evidence** — No `.github/workflows/` directory. `pnpm lint` exits 1 (17 errors). `pnpm build`
exits 1.

**Why it matters** — Nothing prevents a broken build from being committed — as has already
happened. Manual verification does not scale and is not reproducible.

**Fix** — GitHub Actions running install → typecheck → lint → test → build → wrangler config
validation on every push.

**Effort** Small · **Breaking risk** None · **Validation** Workflow runs green.

---

### ARC-13 · API design · Medium
**Evidence** — `GET|POST /api/online` is unauthenticated and accepts a client-chosen `token`.
`src/components/online-counter.tsx` polls it. Each POST does one upsert plus one `DELETE` of stale
rows.

**Why it matters** — On D1, a write on every heartbeat from every tab is unbounded write
amplification against a metered database, driven by anonymous traffic. It is also an availability
risk: cheap to abuse, expensive to serve.

**Fix** — Move presence out of the relational database. Options in order of preference: drop the
feature, use Durable Objects, or keep counts in memory with a coarse periodic flush. Whatever is
chosen, the write must not be per-heartbeat-per-tab on D1.

**Effort** Medium · **Breaking risk** Low (cosmetic feature) · **Validation** Load test; confirm
D1 writes are bounded.

---

## Low

### ARC-14 · Maintainability · Low
**Evidence** — `src/db/client.ts` caches on `globalThis.__MahadiLabs`; the session cookie,
OAuth cookie and OTP hash domain separator all use the string `MahadiLabs`, while the product is
named PyLabs. `README.md` refers to both.

**Why it matters** — Confusing rather than dangerous, but cookie/domain-separator names are
security-adjacent identifiers and renaming them later invalidates every live session and every
outstanding OTP.

**Fix** — Leave the wire values alone (renaming logs everyone out and breaks in-flight OTPs) but
centralise them in `constants.ts` with a comment explaining precisely why they cannot be renamed.

**Effort** Small · **Breaking risk** None if values are preserved; **High** if renamed · **Validation** Suite.

### ARC-15 · Maintainability · Low
**Evidence** — `tsconfig.json` sets `"target": "ES2017"` and includes `**/*.ts` from the repo root
with only `node_modules` excluded, so scripts and config files are type-checked together with app code.

**Why it matters** — ES2017 forces needless downlevelling for a runtime (workerd / modern browsers)
that supports far newer syntax. The broad `include` is why `open-next.config.ts` alone can fail the
whole build.

**Fix** — Raise target to ES2022, and separate app/test/script tsconfig scopes.

**Effort** Small · **Breaking risk** Low · **Validation** Typecheck + build.
