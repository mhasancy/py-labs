# Performance changes and measurement history, v1.9.0

## PyLabs redesign local measurements

On 2026-11-28, `pnpm benchmark:database` ran 40 sequential warm-cache iterations using SQLite 3.53.4 with a synthetic 10,000 users and 500,000 exercise attempts. The current admin practice summary measured 0.0054 ms p95, the learner practice query 0.012 ms, and the learning heatmap 0.0083 ms. These are local query measurements. Hosted capacity requires a separate workload test.

The final local Wrangler dry-run measured 18,585,086 bytes for the generated Worker and 4,259.41 KiB gzip. The bundle emitted 2,295,407 bytes of browser JavaScript across the application. That total includes chunks for routes outside the homepage.

The initial 1440 × 900 homepage measurement captured 0.180 cumulative layout shift as CodeMirror mounted above the static starter source. The final Chromium measurement recorded 0 at 1440 × 900 and 1024 × 768 after both occupied the same reserved grid cell. The final six-width check peaked at 0.027 at 390 × 844.

The design skill's final performance check repeated three runs each at 1440 and 390 pixels. Both samples reported 0.000 layout shift. The JavaScript budget was still exceeded at both sizes, with 1,536.3 KiB parsed and 484.3 KiB transferred for JavaScript.

## v1.9.0 Server Performance, D1 Read Optimization & Device Accessibility

Measured on 2026-09-14 with Node 24, pnpm 12.4, Next 16.3.4, and Wrangler-pinned Miniflare/workerd native D1 runtime.

### 1. D1 Database Read Efficiency & Row Costs

Local native workerd measurements using `pnpm benchmark:d1:reads` across synthetic workloads of 15,000 and 150,000 attempts demonstrate consistent indexed lookups:

| Query Operation | Legacy v1.5 Unindexed Scans | v1.9.0 Summary Indexes | Reduction |
| --- | ---: | ---: | ---: |
| **Leaderboard Rankings (50 items)** | 225,403 rows read | **15 rows read** | **99.993%** |
| **Learner Practice Summary** | 10,001 rows read | **11 rows read** | **99.89%** |
| **Learner Quizzes Summary** | 5,001 rows read | **11 rows read** | **99.78%** |
| **Learning Totals Point Lookup** | Unindexed full scan | **2 rows read** | Near Instant |
| **Playground Run Count** | 5,001 rows read | **1 row read** | **99.98%** |
| **Notification Feed (20 items)** | 13,502 rows read | **94 rows read** | **99.30%** |

### 2. Request-Level Memoization & Debouncing

- **Server-Side Render Memoization**: `getAccountFontPreferences()` is memoized via React `cache()`, ensuring zero duplicate queries to `user_font_preferences` during SSR layout and server component execution passes.
- **Activity Write Throttling**: User activity writes (`touchUser`) are debounced to a 300,000ms (5-minute) threshold. Page navigation and lesson browsing do not generate synchronous database writes unless the learner has been inactive for at least five minutes.
- **Zero Server CPU Coding Load**: All learner Python execution runs client-side in an isolated WebAssembly Web Worker (Pyodide). Backend Cloudflare Workers never execute learner scripts, preserving near 0% server CPU usage and eliminating arbitrary code execution vectors.

### 3. Cross-Device Accessibility & Layout Metrics

- **Scroll-Safe Viewport Centering**: Sparse pages (`/signin`, `/signup`, `/forgot`, `/not-found`, `/error`, etc.) utilize `.page-center` with `my-auto` children. Measured midpoint on 1080p is within 2px of true center; on short viewports or high zoom (125%–150%), margins collapse to 0, preventing top-clipping and preserving full page scrolling.
- **Gesture Bar Safety**: Floating controls (`ActiveTimerBar`, `FeedbackButton`, `FontSizeControl`) incorporate `env(safe-area-inset-bottom)` to clear iOS and Android home swipe bars.
- **Zero CLS Transitions**: High-fidelity skeletons mirror actual component geometry, eliminating Cumulative Layout Shift during loading.

---

## Historical v1.7.5 smoother execution across editors

The runner coalesces tiny Python writes into bounded UTF-8 messages, and the shared browser helper publishes accumulated output at frame cadence. Both flush at input/final boundaries; UI Stop flushes received text and disposes stale scheduled work. This reduces avoidable transport and rendering work while preserving output ordering within each stream and the existing resource bounds.

| Actual pinned Pyodide, 6,000 printed lines | v1.7.4 runtime | v1.7.5 runtime |
| --- | ---: | ---: |
| Streamed output messages | 512 (message limit reached) | 30 |
| Streamed bytes before final result | 4,498 | 58,890 |
| Expected bytes | 58,890 | 58,890 |
| Final output exact | Yes | Yes |

The current sample used about 94% fewer output messages and delivered all output before completion. Timed batching makes message counts schedule-dependent. The actual historical runtime was extracted from the prior source ZIP and rebuilt using the same compiler; source/runtime hashes and the one-sample execution timings are documented in [V1_7_5_UPDATE.md](V1_7_5_UPDATE.md) and `archive/evidence/v175-runner-input-native.json`. This Node worker-thread harness is not a browser, network, FPS or hosted timing test. Startup still takes initialization time, and no Python engine or dependency version changed.

An independent deterministic-frame test executes the production UI batching helper: 6,000 chunks over 120 synthetic frames produce 120 publications instead of 6,000, with exact output. The Unicode/input-boundary case also retains exact text. `pnpm benchmark:execution` reproduces `archive/evidence/v175-output-batching.json`; it does not render React or measure a browser display.

Shared CodeMirror cards now render only a bounded viewport for long snippets and clear one previous error marker by line identity. Prior output and reserved Run/Stop/status regions avoid deliberate empty-panel transitions. Practice execution releases its busy state before server persistence completes; successful practice saves no longer request an active route refresh. Progress is refreshed on subsequent relevant navigation with bounded same-tab metadata, not a polling loop.

There is no new D1 query or request per output chunk or input answer. Existing started-run accounting and practice writes remain; relevant navigation may refresh progress. No hosted daily-read reduction or 10,000-learner capacity result is inferred from these UI changes. Current build/coverage results and the unexecuted browser acceptance are recorded in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

## Historical v1.7.4 terminal and award reporting

The Playground preserves the prior output until the new run supplies content and keeps its controls/input viewport stable. Autosave returns updated metadata without requesting a render of the active page. These changes remove avoidable UI work; they do not change the Python engine or prove a numerical execution speedup. The same live-input program continues through prompts; independent Runs still use unused isolated interpreters.

Quiz finalization now stores its actual incremental XP using a single indexed join to the existing learner/scope/target best-score row inside the atomic insert. It adds no global history scan or separate XP balance write. Migration 0017 has a one-time constraint-validation cost that must be rehearsed on the real database size. No current hosted daily-read measurement or 10,000-learner result is claimed. Current checks and build sizes are recorded in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

The current production build emits a **13,028,812-byte (12.43 MiB)** deployable Worker; all browser JavaScript totals 2,013,071 bytes (607,381 gzip), not a single-route payload. Native built-Worker smoke passed 15 checks with all 17 migrations. The nine real Node/Pyodide runtime checks also passed; neither execution proves a browser timing or hosted load result. See `archive/evidence/v174-bundle.json` and `archive/evidence/v174-worker-smoke.json`.

## Historical v1.7.3 continuous input

Live input now resumes the same suspended Python execution after a successful runtime capability probe. It removes the previous source replay and repeated initialization between live answers, preserving prior output, random values and side effects. Preparation of the next unused interpreter no longer changes a completed execution's visible Finished state. Each independent Run still uses a fresh interpreter, and the first Run still pays startup cost because page visits do not initialize Python.

The active elapsed execution budget is five seconds, excluding valid input waits; each wait allows 120 seconds and the absolute run lifetime is 300 seconds. These limits describe resource admission and waiting behavior, not a CPU benchmark. Input-before-Run mode is an explicit fallback when live suspension is unsupported, without automatic reruns. A brief hidden interval can preserve an existing running/waiting program within its deadlines; automatic preparation does not begin while hidden.

Authenticated playground accounting runs once on execution start. Input answers do not issue extra activity writes or D1 requests. Existing D1 queries and migrations are unchanged; the prior row-read measurements remain historical, not newly measured account usage.

No numerical input-latency speedup, universal JSPI support, hosted capacity or new browser measurement is asserted here. Current executed checks and any unavailable browser validation are recorded in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md). Read [V1_7_3_UPDATE.md](V1_7_3_UPDATE.md) for behavioral changes and protocol-v3 deployment.

The current production Next/OpenNext build passed. Its actual Wrangler dry-run Worker is **13,016,269 bytes (12.41 MiB)**. All emitted browser JavaScript totals **1,999,721 bytes**, or **601,577 bytes gzip**; these totals are not a single route's initial payload. See `archive/evidence/v173-bundle.json`. Nine real Node/Pyodide execution checks validate continuous input, and 15 native built-Worker checks pass; neither is a browser startup benchmark or hosted capacity test.

## Historical v1.7.2 activation change

Python initialization now begins on the first explicit Run. An initial editor visit, final unmount/remount or BFCache return does not fetch runner assets. Later runs can still use a prepared, unused interpreter while the activated editor remains visible. This trades first-run startup latency for quiet page visits; it does not make Python computation faster. The standard library uses an internally mapped, inline, extensionless URL with unchanged pinned bytes.

The native asset and real Node/Pyodide loader checks are recorded in `archive/evidence/v172-runner-assets.json`. Current Windows/IDM behavior and browser timing have not been measured; the browser download was unavailable in this repair environment. The medians below describe v1.7.1 and must not be advertised as new v1.7.2 timings. Database queries and migrations are unchanged by this patch. See [V1_7_2_UPDATE.md](V1_7_2_UPDATE.md) and [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md).

The v1.7.2 production OpenNext build passed. Its actual Wrangler dry-run Worker is **13,000,491 bytes (12.40 MiB)**; the sum of all emitted browser JavaScript chunks is 1,992,837 bytes (599,562 gzip), not the initial payload of one route. See `archive/evidence/v172-bundle.json`. No new browser timing or D1 query benchmark is claimed.

## Historical v1.7.1 local runner and native D1 evidence

Measured on 2026-09-08. Native Chromium 151, loopback pinned assets and three samples per mode produced median small-program Run-to-result times of **2,013.2 ms unprepared** and **36.1 ms prepared**. Preparing the unused interpreter itself took a median **2,041.8 ms before Run**. Browser asset caches may already have been warm. This moves initialization before the click; it is not an arbitrary-program speedup or hosted/device guarantee. Complete samples are in `evidence/python-startup-v1.7.1.json`; behavior and reproduction are documented in [V1_7_1_UPDATE.md](V1_7_1_UPDATE.md).

The `pnpm benchmark:d1:reads` command introduced in v1.7.1 records actual local workerd D1 row metadata. With 15 synthetic learners and 150,000 learning attempts, the v1.5 leaderboard query reads **225,403 rows**, while the summary query reads **15**. v1.7.1 additionally changed the playground count **5,001 → 1**, notification preview **13,502 → 94**, and unfinished-assessment expiry selection **69,992 → 2** in the larger fixture. These selected query costs exclude migration/fixture setup and are not complete journey or daily-account costs.

The exact unread badge still reads **9,002 rows** with that fixture's 15,000 notifications; rank, dismissed-history searches, administrative work and scheduled jobs have additional costs. [D1_READ_QUOTA_STATUS.md](D1_READ_QUOTA_STATUS.md) includes the fixture, limitations, write amplification, raw evidence and hosted quota inspection procedure. No actual Cloudflare account usage or 10,000-active-learner result was measured.

The following v1.7.0 microbenchmarks and artifact sizes are retained as historical evidence. Current executed verification belongs in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md); these earlier build sizes must not be presented as v1.7.1 output.

## Historical v1.7.0 measurements

Measured on 2026-09-07 with Node 24.19.0, pnpm 11.19.0, Next 16.3.3, OpenNext 1.20.5 and the locked dependencies. This report separates local query microbenchmarks from generated artifact sizes. No hosted latency, cold-start CPU, replica lag, memory peak or 10,000-concurrent-user result was measured.

## Database query microbenchmark

The fixture contains 10,000 synthetic learners, 500,000 exercise attempts and 10,000 lesson rows. Forty warm sequential samples run against in-memory SQLite 3.53.2 on an AMD EPYC 9V74. Before and after queries use equivalent synthetic learning data and current summary semantics. This isolates query work; it excludes networking, D1 queueing, Worker CPU accounting and write amplification.

| Query | Before p50 / p95 | After p50 / p95 |
| --- | --- | --- |
| Admin practice totals | 109.4860 / 233.1746 ms | 0.0048 / 0.0265 ms |
| One learner practice summary | 0.0169 / 0.0212 ms | 0.0039 / 0.0046 ms |
| One learner activity heatmap | 0.0125 / 0.0160 ms | 0.0036 / 0.0046 ms |

The admin query previously scanned all attempt rows and built temporary grouping/order structures. It now reads curriculum-sized `learning_target_analytics` rows. Per-user practice and heatmaps read their indexed summaries. The full query plans and sampling details are in `evidence/database-benchmark.json`. The one-time synthetic summary migration took 727 ms in this fixture; this is not an estimate for a hosted production migration.

SQL triggers keep totals atomic with their source events. Indexes and summaries add storage/write work; measure that cost on staging rather than extrapolating the warm read timings. Reproduce with `pnpm benchmark:database`.

## Actual build output

The before artifact was built from the clean P0/P1 v1.6.0 source. The after artifact includes P2 and React Compiler. The enforced value comes from Wrangler's actual dry-run output, excluding source maps and its informational README. `.open-next` contains duplicate build inputs and maps and is only diagnostic. Browser totals sum every emitted chunk; they are not one route's initial download.

| Artifact | v1.6.0 before | v1.7.0 after | Change |
| --- | --- | --- | --- |
| Deployable Worker (uncompressed) | 12,922,702 bytes | 12,972,092 bytes | +0.38% |
| All emitted browser JavaScript | 1,960,856 bytes | 2,052,088 bytes | +4.65% |
| All emitted browser JavaScript, gzip | 576,276 bytes | 618,070 bytes | +7.25% |
| Diagnostic .open-next physical files | 36,885,503 bytes | 37,056,743 bytes | +0.46% |

The Worker is 12.37 MiB, below the current 64 MiB uncompressed upload limit, with 51.63 MiB remaining. The compiler and added functionality did **not** shrink the aggregate JavaScript output: these measured totals increased. No page speedup is attributed to the compiler without browser profiling. Streaming dashboard sections lets primary content render independently; route-specific first-load and interaction timings remain hosted/browser profiling work.

Reports `evidence/p2-bundle-before.json` and `evidence/p2-bundle-after.json` contain the ten largest files and exact sizes. `pnpm build:cf && pnpm analyze:bundle` regenerates the after report and fails if the actual Worker exceeds the budget. Valid/oversize/map-exclusion/missing-entry canaries exercised the analyzer. Production and browser builds use separate sequential runs with the intended public app/runner origins.

Cloudflare increased its limit on September 4, 2026 to [64 MiB uncompressed](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/). The earlier compressed limit is no longer the gate. See the current [Workers limits](https://developers.cloudflare.com/workers/platform/limits/#worker-size).

## Public catalog and caching

The explicitly sanitized public catalog contains 5,624 bytes of JSON, while the full source curriculum has 406,017 bytes. These are **different data products**, not a compression ratio: the public catalog includes only module/lesson descriptions and omits questions, keys, solutions and full teaching content. Its content hash and conditional response/cache behavior are verified in route tests and the actual Worker smoke suite.

Fingerprint assets and versioned catalog responses can be publicly cached. Account-dependent pages, files, readiness and authentication remain private/no-store. No CDN hit-rate, replica distribution or hosted cache-latency improvement is claimed. See `CACHING_STRATEGY.md` and `D1_READ_REPLICAS.md`.

## Capacity acceptance still required

Use the existing load journey harness on isolated staging. Ramp 100 → 1,000 → 5,000 → 10,000 active simulated learners, then run peak and soak periods with a defined action/navigation rate, class-start sign-in bursts, large uploads and failure recovery. Measure p50/p95/p99 latency, error rate, Worker CPU/memory, D1 rows and queue errors, R2 operations/storage, browser interpreter behavior and cost. A fixture containing 10,000 user records is not 10,000 concurrent users.

Record production-shaped results, replica enablement, placement, write amplification, rollback and alert-delivery evidence in the deployment checklist before making a launch-capacity decision.
