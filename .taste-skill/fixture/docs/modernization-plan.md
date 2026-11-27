> Historical planning/decision record. Version claims and verification counts below refer to the recorded earlier snapshot, not the v1.7 release. Current authority is [AGENTS.md](../AGENTS.md), [SECURITY_AUDIT_SUMMARY.md](SECURITY_AUDIT_SUMMARY.md) and [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

# PyLabs Modernization Plan

Derived from the four audits. Every claim here is backed by an executed command or a cited file.

---

## Executive summary

PyLabs's **application logic is healthy**: 90/90 unit tests pass, 40 routes compile cleanly, and
the authorization model is stronger than most production code. The problems are concentrated in a
**Cloudflare adapter layer that was declared but never actually built**, and in three abuse-resistance
gaps (rate limiting, secrets, an injection-prone endpoint).

Two facts reframe the whole effort:

1. **Course content is static.** 29 lessons, 290 questions, 171 reference entries and 6 cheat sheets
   are compiled from `content/*.json` into `src/content/bundle.json` at build time. **None of it is
   in the database, so none of it needs migrating.** The D1 migration is only about *user* data.
2. **The real cost is the sync→async conversion.** 105 synchronous query functions across 38
   consumers must become async, because D1 has no synchronous API. This is mechanical but broad, and
   it is the majority of the work.

---

## Verified progress already made

| Item | Status | Evidence |
|---|---|---|
| Build blocker ARC-01 | **Fixed** | Installed `@opennextjs/cloudflare@1.20.5`, rewrote `open-next.config.ts`. `tsc --noEmit` → exit 0; `pnpm build` → exit 0 (was exit 1) |
| Secrets removed from tree | **Done** | `.env.local`, `pylabs.db`, `e2e.db` excluded from the working copy and from all deliverables |
| ARC-02 confirmed, not assumed | **Proven** | `opennextjs-cloudflare build` produced `.open-next/worker.js`, and `grep` found `better-sqlite3` **inside the bundled server chunks** — it would fail at runtime in workerd |

That last item is the key feasibility result: the adapter works, and the *only* thing standing
between this app and Workers is the data layer.

---

## Must fix before production

| # | Item | Issues | Effort |
|---|---|---|---|
| 1 | Rotate the four leaked credentials | SEC-01 | **Yours — I cannot do this** |
| 2 | Async data layer + D1 bindings; remove `better-sqlite3` from Worker paths | ARC-02, ARC-03, ARC-08 | Large |
| 3 | Real D1 migration files; remove boot-time DDL | ARC-04, ARC-07 | Medium |
| 4 | Rate limiting on sign-in, recovery, OTP send | SEC-02, SEC-04 | Medium |
| 5 | Parameterise the `/api/online` SQL | SEC-03 | Small |
| 6 | Native R2 binding; drop S3 access keys and `@aws-sdk/client-s3` | SEC-14, PERF-04 | Medium |
| 7 | Password hashing decision (bcrypt CPU on Workers) | SEC-07, PERF-06 | **Needs your approval** |
| 8 | `error.tsx` / `loading.tsx`; fix the expired-session dead end | UX-01, UX-02, ARC-09 | Small |
| 9 | Redact OTPs/phones from logs; fail closed in production | SEC-11 | Small |
| 10 | Lint clean + CI gate | ARC-12, R-10 | Small |

## Should fix soon
Password policy max ≥64 (SEC-05) · CSP + HSTS, Report-Only first (SEC-06) · admin pagination
(ARC-06/PERF-02/UX-06) · presence-polling writes (ARC-13/PERF-03) · session rotation + idle timeout
(SEC-08) · static prerendering of course routes (**PERF-01 — highest performance leverage**) ·
split `queries.ts` by domain (ARC-05) · upload magic-byte checks (SEC-10).

## Nice to have
Per-field form errors (UX-05) · consolidate the two UI kits (UX-03/ARC-11) · defer landing
animations (UX-04/PERF-10) · streaming uploads (PERF-08) · ES2022 target (ARC-15/PERF-09) ·
contrast sweep (UX-07) · `EmptyState` primitive (UX-08).

---

## Phased roadmap

**Phase A — Foundation** *(no behaviour change)*
Files: `package.json`, `tsconfig.json`, `eslint.config.mjs`, `open-next.config.ts`, `.env.example`,
`src/lib/constants.ts`, `.github/workflows/ci.yml`.
Adapter installed ✅ · lint to zero · `no-floating-promises` + `no-misused-promises` enabled **before**
the async conversion so missed `await`s become compile errors · centralise constants · CI.
*Rollback: revert commit; no data touched.*

**Phase B — Data layer** *(the large one)*
Files: `src/db/client.ts`, `src/lib/queries.ts` → `src/server/data/*`, all 38 consumers,
`migrations/`, `src/lib/cloudflare-d1.ts` (delete).
Async conversion · binding-resolved client · generated migrations · `batch()` replacing
`sqlite.transaction()` · better-sqlite3 demoted to `devDependency`.
*Rollback: feature-flag the client resolver; SQLite path stays intact for local/test.*

**Phase C — Security hardening**
Files: `src/app/actions/auth.ts`, `src/app/api/online/route.ts`, `src/lib/sms.ts`,
`next.config.ts`, new `src/lib/rate-limit.ts`, `src/lib/logger.ts`.
Rate limiting · SQL parameterisation · log redaction · CSP Report-Only · typed domain errors.
*Rollback: per-control env toggles.*

**Phase D — Storage**
Files: `src/lib/storage.ts` → `src/server/storage/*`, `src/app/actions/files.ts`,
`src/app/api/files/[id]/route.ts`.
R2 binding · keys namespaced by user · magic-byte checks · orphan sweep · remove AWS SDK.
*Rollback: keep the S3 path behind a flag for one release.*

**Phase E — UI completion** *(evolve, not redesign)*
`error.tsx`/`loading.tsx`/`EmptyState` · expired-session redirect · admin pagination · per-field
errors · deferred animations.

**Phase F — Deploy & verify**
`wrangler.jsonc` with dev/staging/prod environments, current compat date, generated binding types,
observability · full verification run · release package.

---

## Recommended target stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Next.js 16.3.3** (keep) | Works; adapter supports `>=16.3.3` exactly |
| Adapter | **`@opennextjs/cloudflare` 1.20.5** | Latest **stable**; peer-compatible with this Next and Wrangler 4.127.1. Verified: builds a Worker |
| Database | **D1 via native binding** + Drizzle | Brief requires bindings, not REST. Schema is already D1-compatible |
| Local/test DB | **better-sqlite3 as `devDependency`** | Keeps fast offline tests; must be unreachable from Worker code |
| Storage | **R2 native binding** | Deletes the access-key class of risk and a large dependency |
| Hashing | **PBKDF2 (Web Crypto)** with bcrypt dual-verify | Needs approval — see below |
| Validation / Styling / UI | **Zod 4, Tailwind v4, Radix** (keep) | All already correct and modern |
| Tests | **Vitest + Playwright** (keep) | 90 passing tests are an asset |
| Observability | **Workers native** (`observability.enabled`) | No new vendor; no secrets in logs |

**Rejected:** migrating off Next/Drizzle/Zod (no measurable value, high risk) · D1 over HTTP REST
(brief requires bindings; adds latency and a token) · Auth.js (would create a second session model
alongside a working one) · a UI framework change (current design system is good).

---

## Decisions needing your approval

1. **Password hashing (SEC-07).** bcryptjs cost-10 is ~50–100 ms of blocking CPU per sign-in inside
   Workers' CPU budget — the most likely runtime failure. Recommended: PBKDF2-HMAC-SHA-256 via Web
   Crypto, with **lazy migration** (keep verifying existing bcrypt hashes; transparently re-hash on
   next successful sign-in). No password is invalidated, no user action needed.
   *Alternative:* keep bcryptjs and accept the risk — I'd require a load test before go-live.
2. **Existing learner data.** Does production data migrate into D1, or does D1 start empty?
   I have **not** touched `pylabs.db` and will not without instruction.
3. **Boot-time DDL → migrations (ARC-04).** This is the destructive-migration boundary.
4. **Presence feature (ARC-13/PERF-03).** Remove, move to Durable Objects, or accept D1 writes?
5. **`ADMIN_EMAIL` default.** Currently defaults to a real personal address in `src/lib/roles.ts`.
   I propose failing fast when unset in production instead.
6. **Macro-enabled/archive uploads (SEC-10).** Keep `.docm`/`.xlsm`/`.zip` with no scanning, or drop?
7. **Unknowns from the brief** left as placeholders: current hosting, dev/staging/prod environment
   names, and whether the target is your own Cloudflare account or a managed one.

---

## Target architecture

```mermaid
flowchart TB
  B["Browser — Pyodide 3.14 WASM<br/>learner code runs client-side only"]
  CDN["Cloudflare edge cache<br/>prerendered course routes (PERF-01)"]
  W["Worker — Next.js 16 via @opennextjs/cloudflare"]
  RL["rate-limit + typed errors + redacted logs"]
  DATA["src/server/data/* — async, domain-split"]
  ST["src/server/storage/* — R2 abstraction"]
  D1[("D1 — user data only")]
  R2[("R2 — uploads, private")]
  CT["src/content/bundle.json<br/>build-time, no DB"]

  B --> CDN --> W
  W --> RL --> DATA --> D1
  RL --> ST --> R2
  W --> CT
```

## Risks and rollback

| Risk | Mitigation |
|---|---|
| Missed `await` in the 105-function conversion | Enable promise lint rules **first**; full suite + E2E per module |
| D1 latency > local SQLite | PERF-01 prerendering removes DB round-trips from the hot path |
| CSP breaks Pyodide (core feature) | Report-Only first; E2E must prove Python still executes |
| Password migration | Dual-verify — never invalidates a stored hash |
| Worker size / CPU limits | Removing AWS SDK shrinks the bundle; measure before go-live |

Each phase is a separate commit on a branch, independently revertable. Phases A/C/E touch no data.
Phase B is the only one requiring a data-migration rollback plan, which is why it needs approval.

---

## Honest status

**Not production-ready, and I will not call it that.** Phase A is partially complete (build
unblocked, verified). Phases B–F are planned and specified but **not implemented**. The critical
credential rotation is outside my control. `pnpm test:cf`, `test:r2` and `test:d1` cannot be run
without live credentials, which I will not invent.
