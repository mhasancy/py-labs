> Historical discovery/audit snapshot, preserved as evidence of earlier code. This file does not describe v1.7 configuration, current dependencies or current test results. Use the [current architecture](../ARCHITECTURE.md), [security implementation summary](../SECURITY_AUDIT_SUMMARY.md) and [testing evidence](../TESTING_EVIDENCE.md) for present decisions.

# Performance Audit — PyLabs

Measurements are from the executed production build (`pnpm build`, Next 16.3.3 + Turbopack,
40 routes, ~22 s compile) and static analysis. Where I could not measure, I say so.

---

## Critical

### PERF-01 · Performance · **Critical** — every route is dynamic, including fully static content
**Evidence** — The build marks **every** application route `ƒ (Dynamic) server-rendered on demand`.
Only `/icon`, `/icon.svg`, `/apple-icon`, `/robots.txt`, `/sitemap.xml` are `○ (Static)`.
Yet **8 routes already declare `generateStaticParams()`**: `/lesson/[id]`, `/module/[id]`,
`/quiz/[lessonId]`, `/cheatsheet/[id]`, `/reference/[category]`, `/reference/[category]/[id]`,
`/practice/[moduleId]`, `/exam/module/[id]`. Their content comes from `src/content/bundle.json`,
compiled at build time — it cannot change at runtime.

**Root cause** — `src/components/nav.tsx:54` calls `await currentUser()`, which reads `cookies()`.
The nav is rendered by the root layout, so **every page in the application is forced dynamic**,
including the 29 lessons, 290 quiz questions and 171 reference entries that are pure static content.
The `generateStaticParams()` declarations are therefore inert.

**Why it matters** — This is the highest-leverage performance finding in the codebase. Today it costs
a server render per lesson view. **After the D1 migration it gets much worse**: each of those renders
becomes a network round-trip to D1 from the Worker, on content that never changes. The course
material — the thing learners spend all their time reading — is the slowest part of the app for no
reason.

**Fix** — Move the user-dependent part of the nav into a small client island (or a separate
Suspense-wrapped server component) so the static shell can be prerendered and cached at the edge,
while the auth-dependent chrome hydrates or streams separately. Then the 8 static routes genuinely
prerender and are served from Cloudflare's cache.

**Effort** Medium · **Breaking risk** Medium (the nav is on every page; needs careful E2E) ·
**Validation** Build output shows `○`/`●` for those 8 routes; verify signed-in and signed-out
navigation still render correctly at both breakpoints.

---

## High

### PERF-02 · Database · **High** — the admin console recomputes a full leaderboard per request
**Evidence** — `adminUsers()` → `leaderboard(10_000)` → `LEADERBOARD_SQL`, a multi-table aggregate
(`users` ⋈ `lesson_progress` ⋈ `exercise_attempts` ⋈ `quiz_attempts` + a correlated
`GROUP BY` subquery for perfect scores), then **JS `.sort()`**, then a second unbounded
`db.select().from(users)`, then **JS `.filter()`** for the search term.

**Why it matters** — Two full table scans plus an aggregate on every `/admin` load, with sorting and
filtering done after the data is already in memory. On local SQLite this is merely wasteful; on D1
it is metered per row read, subject to CPU limits, and crosses the network. The admin console is
also exactly the page you need to work when something is wrong.

**Fix** — Push sort, filter and `LIMIT`/`OFFSET` into SQL; add supporting indexes; consider a
materialised leaderboard snapshot refreshed on a schedule rather than per request. (Same fix as
ARC-06 / UX-06.)

**Effort** Medium · **Breaking risk** Low · **Validation** Row-read counts before/after on a seeded
5,000-user dataset.

### PERF-03 · Database · **High** — write amplification from presence polling
**Evidence** — `POST /api/online` performs an upsert **plus** a `DELETE` of stale rows on every
heartbeat, from every open tab, unauthenticated (`src/app/api/online/route.ts`).

**Why it matters** — Unbounded writes to a metered database driven by anonymous traffic. Two tabs per
learner × a 30-second poll is a continuous write load with no user value proportional to its cost,
and it is trivially amplified by an abuser.

**Fix** — See ARC-13: remove, move to Durable Objects, or batch in memory with a coarse flush.

**Effort** Medium · **Breaking risk** Low · **Validation** Confirm bounded D1 writes under load.

### PERF-04 · Bundle · **High** — 55 of 69 components are client components
**Evidence** — `grep -rl '"use client"' src/components src/app | wc -l` → **55** of 69.
`recharts` (a large charting library) is imported by `src/components/admin-charts.tsx`.
`@aws-sdk/client-s3` is a heavyweight server dependency.

**Why it matters** — Client components ship JavaScript to every visitor. Several are client-side only
to attach a trivial handler. On Workers, bundle size also counts against the Worker size limit, and
`@opennextjs/cloudflare` packages the server bundle into the Worker — so server-side bloat becomes a
deployment constraint, not just a cold-start cost.

**Fix** — Audit the 55 and demote those needing no interactivity. Confirm `recharts` is dynamically
imported and reaches only `/admin`. Removing `@aws-sdk/client-s3` in favour of the native R2 binding
is a large server-bundle win (and a security win — SEC-14).

**Effort** Medium · **Breaking risk** Low · **Validation** Per-route First Load JS before/after;
Worker bundle size under limit.

---

## Medium

### PERF-05 · Caching · **Medium** — no caching strategy beyond `revalidatePath`
**Evidence** — 69 `revalidatePath` calls across the actions; **zero** uses of `revalidate`,
`unstable_cache`, `"force-static"` or any cache directive
(`grep -rn 'revalidate =\|force-static\|unstable_cache' src/app` → none).

**Why it matters** — Invalidation is well handled but there is nothing to invalidate, because nothing
is cached. Read-heavy, rarely-changing data — the leaderboard is the obvious case — is recomputed on
every request.

**Fix** — Time-based revalidation for the leaderboard and other tolerant reads; edge caching for the
static course routes once PERF-01 is fixed.

**Effort** Small · **Breaking risk** Low · **Validation** Cache-hit ratio; confirm mutations still
invalidate correctly.

### PERF-06 · Runtime limits · **Medium** — bcrypt CPU on Workers
**Evidence** — `bcrypt.hashSync(password, 10)` (pure-JS `bcryptjs`) on the sign-in/sign-up path.

**Why it matters** — ~50–100 ms of blocking CPU inside a strict per-request CPU budget, on a
single-threaded isolate. The likely failure is intermittent auth errors under load — the worst kind
to debug. Same issue as SEC-07, listed here because it is also a throughput problem: a blocking hash
stalls every concurrent request on that isolate.

**Fix** — PBKDF2 via Web Crypto with lazy re-hash migration (needs approval — SEC-07).

**Effort** Medium · **Breaking risk** Medium · **Validation** Measure CPU per sign-in under
concurrency in a workerd preview.

### PERF-07 · Media · **Medium** — no image optimisation pipeline
**Evidence** — `grep -rn "next/image" src` → **0**. `grep -rn "<img" src` → 0. Avatars come from
Google (`users.image` holds a remote URL) and are rendered via the `avatar` primitive.

**Why it matters** — Low impact **today** because the app is text-and-code heavy with almost no
imagery — I want to be accurate rather than inflate this. It matters as a forward-looking gap: the
moment anyone adds a screenshot or a course illustration there is no optimisation path, and remote
Google avatars are unoptimised and uncached.

**Fix** — Adopt `next/image` for any raster imagery; configure `remotePatterns` for Google avatar
hosts; confirm the chosen image strategy is supported by the OpenNext Cloudflare adapter (it needs
explicit configuration on Workers).

**Effort** Small · **Breaking risk** Low · **Validation** Lighthouse; verify avatars still render.

### PERF-08 · Streaming · **Medium** — uploads are fully buffered in memory
**Evidence** — `src/app/actions/files.ts`: `Buffer.from(await entry.arrayBuffer())` loads the whole
file, then `putObject(bytes)`. Limit is 10 MB/file; `next.config.ts` sets
`serverActions.bodySizeLimit: "12mb"`.

**Why it matters** — 10 MB of heap per concurrent upload inside a memory-limited Worker isolate.
A handful of simultaneous uploads is a plausible OOM. **Downloads are already streamed correctly**
(`src/app/api/files/[id]/route.ts` converts a Node stream to a web `ReadableStream` and comments on
exactly this reasoning) — so the download half of the problem is already solved; only the upload
half is not.

**Fix** — Stream the request body directly to R2 via the binding's streaming `put`, avoiding full
buffering. Note the size check must then be enforced during streaming rather than up front.

**Effort** Medium · **Breaking risk** Medium (upload is a critical workflow) · **Validation** Upload
at the 10 MB limit; measure peak isolate memory.

---

## Low

### PERF-09 · Build config · **Low**
`tsconfig.json` targets **ES2017**, forcing downlevel output for a runtime (workerd, modern
browsers) that supports ES2022 natively — larger, slower code for no compatibility benefit.
**Fix**: raise to ES2022. **Effort** Small · **Risk** Low.

### PERF-10 · Core Web Vitals risk · **Low–Medium** (unmeasured)
Landing page renders a canvas animation (`code-rain`), a typewriter heading and animated counters as
client components. Expect elevated TBT/INP on low-end mobile. **I have not measured this** — no
Lighthouse run was performed, and I will not report numbers I did not produce. **Fix**: defer/idle-mount
per UX-04, then measure. **Validation**: Lighthouse mobile before/after.

---

## Summary and expected impact

| Severity | Count | IDs |
|---|---|---|
| Critical | 1 | PERF-01 |
| High | 3 | PERF-02, PERF-03, PERF-04 |
| Medium | 4 | PERF-05 … PERF-08 |
| Low | 2 | PERF-09, PERF-10 |

**The single most valuable change is PERF-01.** The course content — 29 lessons, 290 quiz questions,
171 reference entries — is fully static and already has `generateStaticParams()` written for it. One
architectural change to the nav unlocks edge-cached delivery for the majority of learner traffic, and
it matters more after the D1 migration than before it, because it removes database round-trips from
the hot path entirely.
