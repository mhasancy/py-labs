> Historical planning/decision record. Version claims and verification counts below refer to the recorded earlier snapshot, not the v1.7 release. Current authority is [AGENTS.md](../AGENTS.md), [SECURITY_AUDIT_SUMMARY.md](SECURITY_AUDIT_SUMMARY.md) and [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

# Decision Log

| # | Decision | Status | Rationale |
|---|---|---|---|
| D-01 | Keep Next.js 16, Drizzle, Zod, Tailwind v4, Radix | **Decided** | All modern and working; migrating adds risk with no measurable value |
| D-02 | Keep the existing session model (opaque token + httpOnly cookie + `sessions` row) | **Decided** | Server-side revocation already works; Auth.js would add a second parallel session model |
| D-03 | Adopt `@opennextjs/cloudflare@1.20.5` | **Decided & verified** | Latest stable; peers `next >=16.3.3` and `wrangler ^4.125.0` both satisfied. Build verified: `tsc` and `next build` exit 0, `.open-next/worker.js` produced |
| D-04 | Use native D1/R2 bindings, not the REST API | **Decided** | Brief requires bindings; removes latency and removes the D1 API token and R2 access keys entirely |
| D-05 | Delete `src/lib/cloudflare-d1.ts` and `getD1Db()` | **Decided** | Proven unreachable (`grep -rn getD1Db src script` → definition only, zero call sites); misleads readers into thinking D1 is live |
| D-06 | `better-sqlite3` → `devDependency`, local/test only | **Decided** | Native addon cannot load in workerd. Confirmed present in the bundled Worker chunks today |
| D-07 | No UI redesign; complete the state matrix instead | **Decided** | Token system + 24 Radix primitives are already good; real defects are structural (missing loading/error/empty states, no pagination) |
| D-08 | bcrypt → PBKDF2 (Web Crypto) with lazy dual-verify migration | **Implemented; work factor decided in D-15** | Auth change. ~50–100 ms blocking CPU per sign-in is the most likely Workers runtime failure |
| D-09 | Boot-time DDL → ordered D1 migration files | **AWAITING APPROVAL** | Destructive-migration boundary |
| D-10 | Migrate existing `pylabs.db` learner data into D1? | **AWAITING DECISION** | Not touched. Will not migrate real user data without instruction |
| D-11 | Presence polling (`/api/online`): remove / Durable Objects / accept D1 writes | **AWAITING DECISION** | Per-heartbeat-per-tab writes to a metered DB |
| D-12 | `ADMIN_EMAIL` must be set explicitly in production | **PROPOSED** | Currently defaults to a real personal address in `src/lib/roles.ts` |
| D-13 | Credential rotation | **YOURS — cannot be done by me** | Exclusion from the repo is not rotation |
| D-14 | Keep XP for browser-checked coding exercises (audit F004, 2026-09-24) | **Decided by owner** | Kept as a product feature, as a deliberate exception to the AGENTS.md rule that exercise completion earns no verified XP; reconciling AGENTS.md is the owner's call. The server owns the XP value (curriculum difficulty) and records hint and solution reveals before returning their text. Awards apply those server records. **Remaining risk:** expected output reaches the browser for local checks, so a learner who knows it can claim each exercise once, at its curriculum value. The feature must not be described as verified mastery. |
| D-15 | Accept 100,000 PBKDF2 rounds in production (audit F009, 2026-09-24) | **Accepted by owner** | Below the 600,000 target. A local workerd probe on 2026-09-24 supported both (600,000 in 88 ms, 100,000 in 14 ms), but local timing is not hosted Workers CPU. The acceptance stands on the owner's sign-off, not on hosted evidence. **Still required:** run `pnpm password:probe --url https://<temporary-probe>.workers.dev` with `PROBE_TOKEN` against a temporary probe Worker, record the result, and revisit this decision if hosted CPU allows a higher factor. Raising it later upgrades hashes on sign-in through the legacy path. |
| D-16 | Guest coding practice requires sign-in (2026-09-24) | **Decided by owner** | Supersedes the AGENTS.md line "Guest practice remains usable". Lesson exercises, module labs and the practice hub are locked for guests; lessons, worked examples, the playground and guest lesson-quiz checks stay open. |
| D-17 | HSTS `includeSubDomains` (audit F011, 2026-09-24) | **Decided by owner** | The owner confirmed every `mahadi.net` subdomain serves HTTPS. Any new subdomain must serve HTTPS before it goes live. Preload is not requested. |
| D-18 | Apply the -5 XP/day non-meaningful name penalty (2026-09-24) | **Decided by owner** | The UI already promised it. Hourly maintenance charges active accounts once per UTC day, from the day after the change, until a meaningful name is set; total XP is floored at zero. |
