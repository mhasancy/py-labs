# Performance review

Scope: whole repo. Report only; no source edited. Branch `codebase-architecture`, HEAD `e5c7687` plus a dirty working tree.
Agent: Claude Code (Sonnet 5.5).

## Task list (AGENTS.md rule)

- [x] 1. `pnpm analyze:bundle`
- [x] 2. `pnpm benchmark:database` (and `pnpm benchmark:d1:reads` for rows read)
- [x] 3. Lesson view / enriched-lesson-view sizes
- [x] 4. Client vs server split
- [x] 5. Suspense and streaming on dashboard and lesson
- [x] 6. Worker bundle size
- [x] 7. Write report and AGENT_LOG entry
- [ ] 8. Owner: rebuild fresh (`pnpm build:cf`) and re-measure before acting on any item below

## Read this first: what the numbers are

- Local, synthetic, single machine. Nothing here shows hosted latency, D1 cost under load, regional replication or 10,000-learner capacity.
- **The bundle numbers are from stale artifacts.** `analyze:bundle` ran `wrangler deploy --dry-run` against the existing `.open-next` (built 2026-10-03 18:02) and `.next` (22:35). It did not rebuild. The working tree has uncommitted edits to ~50 files since, so the sizes below describe the 3 Oct build, not today's source.
- Side effect: the scripts rewrote `docs/evidence/{p2-bundle-after,database-benchmark,d1-row-reads}.json`. They were clean before my run; I restored them with `git checkout` and `git status docs/evidence` is now clean. Expect these files to dirty again when you repeat the scripts.

## 1. Worker bundle (measured, stale build)

| Metric | Value |
|---|---|
| Deployable `custom-worker.js` (uncompressed) | 28,872,756 B (27.5 MiB), 43% of the 64 MiB limit |
| Same, `gzip -9` (my measurement, not the script's) | 5,900,491 B (5.6 MiB) |
| `.open-next` total | 76,453,977 B in 1,864 files (diagnostic only) |
| `handler.mjs` | 24,347,731 B |

Reading: under the uncompressed limit with margin. The gzip figure matters if the account plan has a compressed-size cap; check the plan limit before relying on it (I did not verify current Cloudflare limits).

Largest contributors, from `analyze:bundle`:

- `src/content/bundle.json` is **3.7 MB** and appears as two server chunks (`ssr/src_content_*` 3,775,082 B and `src_content_*` 3,772,854 B). The curriculum is bundled twice, about 7.5 MB, and parsed at isolate start. Every route that touches `@/content` pays this on a cold isolate. This is the clearest Worker-size item.
- `capsize-font-metrics.json` 4.3 MB (Next internals), `handler.mjs.meta.json` 0.9 MB.
- Unverified: why two copies exist, and whether lessons could load per-id JSON instead.

## 2. Browser JavaScript (measured, stale build)

- All emitted JS: 10,248,818 B raw, 2,579,440 B gzip. This is a sum over every chunk, not any one page.
- Per-route first load (`.next/diagnostics/route-bundle-stats.json`, uncompressed):

| Route | First-load JS |
|---|---|
| `/admin` | 1,618,285 B |
| `/lesson/[id]` | 1,407,226 B |
| `/docs` | 1,296,486 B |
| `/playground` | 1,288,431 B |
| `/module/[id]`, `/practice/[moduleId]` | 1,259,505 B |
| `/` | 1,214,068 B |
| `/dashboard` | 1,212,985 B |

- `/` is already 1.21 MB. About 14 chunks are shared by every route, so the floor is a shared baseline, not per-page code. `/lesson/[id]` adds only ~0.19 MB over `/`. Reducing the baseline (root layout and shared client components) would move every route; trimming lesson views would not.
- Not done: I did not identify what the shared chunks contain (the output has no module names). Next step: a module-level analysis (check the installed Next 16.3 docs for its analyzer) rather than guessing.
- Sizes are uncompressed; per-route gzip was not measured.

## 3. Lesson views and `enriched-lesson-view`

- 61 bespoke `*-view.tsx` files, 4,750,646 B of source in total. Largest: `what-is-python-view` 183 KB, `first-program-view` 162 KB, `syntax-comments-view` 161 KB, `variables-constants-view` 150 KB, `operators-view` 144 KB, `data-types-conversion-view` 144 KB, `file-handling-view` 130 KB.
- They are already split: `lazy-views.tsx` is a client module wrapping each in `next/dynamic`, so a lesson request loads one view's chunk. This is the right shape. I did not measure emitted per-view chunk sizes, so "source KB" is not "shipped KB".
- `enriched-lesson-view.tsx` is 1,811 lines / 90,851 B, `"use client"`, imported statically by `lesson/[id]/page.tsx`. Lessons without a bespoke view pass `lessonSummary(lesson)` and the whole `lesson.enriched` object as props, which is serialized into the RSC payload and hydrated. Large enriched lessons therefore cost payload and hydration, not just chunk size. Candidate: render static blocks (headings, text, tables, code) as Server Components and keep only interactive blocks client-side. Unmeasured; check the payload size of the largest enriched lesson first.
- `src/content` is imported only via `import type` from client files (`enriched-lesson-view`, `quiz`), so the 3.7 MB bundle does not reach the browser.

## 4. Client vs server split

- 152 of 245 `.tsx` files are `"use client"` (62%), including all 61 bespoke views.
- `layout.tsx` and `components/ui.tsx` are not client modules.
- Whether the bespoke views need to be client files depends on how much interaction they hold; I did not read them. The owner excluded these views from the ponytail review, so this is flagged, not recommended.
- `recharts` is confined to `components/admin-charts.tsx` (imported by the admin page only). `/admin` is the heaviest route at 1.62 MB; whether the chart is lazy-loaded was not checked.

## 5. Streaming and Suspense

- `src/app` has `Suspense` in exactly one file: `dashboard/page.tsx` (two boundaries: learning activity, recent quiz attempts). The first-paint data (`progress`, rank, daily goal, reviews, sessions) is fetched in one `Promise.all` before anything streams.
- 20 routes have `loading.tsx`. **`lesson/[id]` has none and no Suspense.**
- `lesson/[id]/page.tsx` awaits `currentUser()` and then a `Promise.all` of `progressSnapshot`, `lessonTimerOffIds`, `getNote`, `isBookmarked` before returning any HTML. The file's own comment says the lesson body is static and only per-user badges are dynamic, but the body is not streamed ahead of those queries. Candidate: render the static lesson shell first and put user-state parts behind a Suspense boundary. Impact is unmeasured (needs TTFB/LCP from a real run). AGENTS.md requires authenticated HTML to stay private/no-store, so any change must keep that.
- The page has `generateStaticParams`; whether the static part survives `currentUser()` (a cookie read) making the route dynamic was not verified.

## 6. D1 rows read (local synthetic, native workerd, 15 users)

From `pnpm benchmark:d1:reads` (rows read per call, not time):

| Query | v1.5 @15k attempts | v1.7+ @15k | v1.5 @150k | v1.7+ @150k |
|---|---|---|---|---|
| leaderboard | 22,903 | 15 | 225,403 | 15 |
| learnerPractice | 1,001 | 11 | 10,001 | 11 |
| learnerQuizzes | 501 | 11 | 5,001 | 11 |
| streak | 2,005 | 62 | 20,005 | 62 |
| notificationFeed | 1,352 | 94 | 13,502 | 94 |
| notificationUnread | 902 | 902 | 9,002 | **9,002** |
| playgroundCount | 501 | 1 | 5,001 | 1 |

- The summary-table work removed the history scans: rows read stay flat as attempts grow 10x.
- **`notificationUnread` still scales linearly** (902 to 9,002 rows). It is the only measured query that grows with data. AGENTS.md already documents exact unread as a known cost.
- `pnpm benchmark:database` (adminPractice, learnerPractice, heatmap, before/after): all "after" queries use index SEARCH, no table scans; p50 0.004-0.006 ms, p95 at most 0.013 ms. These are in-process SQLite timings, not D1 latency, and say nothing about network or replicas.
- Gap: the benchmarks cover 7 named queries, not whole pages. I could not produce rows scanned per page for `/lesson/[id]`, `/dashboard` or `/admin`. That needs hosted Row Metrics or a per-request counter. From the code: lesson is about 4 queries plus `currentUser` for a signed-in user; dashboard is 5 in the first batch plus 2 inside Suspense.

## Ranked candidates (impact unmeasured; verify each with a fresh build first)

1. Stream the lesson page: static shell first, user state behind Suspense, add `lesson/[id]/loading.tsx`. Highest-traffic route, no streaming today.
2. Find out why `bundle.json` is emitted twice (3.7 MB x 2) and whether lessons can load per-id. Affects Worker size and cold start.
3. Identify the ~1.2 MB shared first-load baseline with a module-level analyzer. It affects every route, including `/`.
4. Check `/admin` (1.62 MB): lazy-load `recharts` if not already.
5. Render static `enriched-lesson-view` blocks server-side to cut RSC payload and hydration for non-bespoke lessons.
6. Revisit `notificationUnread` only if hosted Row Metrics show it matters.

## Not done

No fresh `pnpm build:cf`; no Lighthouse/CWV; no real TTFB; no per-view emitted chunk sizes; no module-level bundle analysis; no hosted measurement of anything.
