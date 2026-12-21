# Server and storage call inventory

What each page, action and job asks of the server, for a guest and for a signed-in learner, with D1 rows read and written. It follows the working tree of `feat/server-call-cuts` on 2026-12-08, uncommitted changes included. Production still ran the older `main` when the Cloudflare figures were taken, so a row says when a measured figure comes from code this branch changes. The previous version of this file (an audit at 8fa75d6 with pre-2026-12-07 URLs and the dropped notification tables) is in git history.

## Task list

- [x] Read the previous inventory and route list; note what is stale.
- [x] Trace the shared layout, session, header and rate limits.
- [x] Trace every page, Server Action, API route and the hourly job.
- [x] Pull 7 days of Cloudflare data: per-query D1 rows (production and staging), D1 per day, Workers, R2, edge requests per path.
- [x] Measure the review-stats join on production D1 (rows per card).
- [x] Write this inventory and the evidence entry.
- [x] Measure CPU per route and action against the 10 ms Workers Free limit (production request log).
- [x] Check every costly row against the code and write ranked suggestions; correct the admin layout storage figure.
- [x] Make suggestions 3, 4, 5, 6 and 8 (owner, 2026-12-08; 7 skipped, 1 waits for production approval) and update the affected rows.
- [x] Stop logging Playground Runs for signed-in learners too and retire Tinkerer; stay on Workers Free (owner, 2026-12-09).

## How to read the numbers

| Unit | Meaning |
| --- | --- |
| Request | One HTTP request to the `pylabs` Worker: a page GET, a Server Action POST, an API call. |
| Query | One D1 statement. A `rawBatch` is several queries in one round trip. |
| R / W | D1 rows read / rows written, the billed units. Writes include index entries and every row a trigger writes. |
| P | Average per run on production D1, `wrangler d1 insights mahadi-labs --time-period 7d` (2026-12-01 to 2026-12-08). |
| S | Average per run on staging D1, which runs this branch, same command with `--env staging`. |
| X | Measured once by hand on production D1 (`wrangler d1 execute --remote`, `meta.rows_read`). |
| E | Estimated from the SQL and its index; not measured. |

Per-learner figures grow with that learner's own rows (lessons, practice records, review cards, files). The averages are for today's learners.

## Cloudflare account, 7 days to 2026-12-08

### Workers

| Worker | Requests | Notes |
| --- | --- | --- |
| `pylabs` (production app) | 25,438 | 953 ended `exceededResources` (3.7%), stopped at about 10 ms CPU. Successful requests: CPU p50 36 to 44 ms, p99 760 to 826 ms (2026-12-07 and 08). |
| `pylabs-tail-logger` | 25,693 | One invocation per `pylabs` request. This branch removes it; the deployed Worker still runs until it is deleted. |
| `pylabs-python-runner` | 1,895 | Serves the Pyodide runtime and assets. No D1, no R2, no app credentials. |
| `pylabs-staging`, `pylabs-python-runner-staging` | 808, 116 | Staging. |

### D1, rows per day

| Database | Rows read, 8 days | Rows written, 8 days | Peak day |
| --- | --- | --- | --- |
| `mahadi-labs` (production app) | 360,016 | 27,492 | 2026-12-01: 145,200 read, 8,760 written |
| `pylabs-logs` (tail logger) | 312,665 | 167,104 | 2026-12-01: 56,924 written |
| `mahadi-labs-staging` | 76,065 | 8,802 | 2026-12-01: 25,917 read, 5,296 written |

The D1 free allowance is per account (5,000,000 rows read and 100,000 rows written a day). On 2026-12-01 the account wrote 71,689 rows, 72% of the daily write allowance; the log database wrote 79% of them. Production app reads peaked at 3% of the read allowance.

### R2

| Bucket | Operations, 7 days | Stored |
| --- | --- | --- |
| `mahadi-labs` | ListObjects 169 (hourly sweep), PutObject 18, DeleteObject 12, GetObject 10, HeadBucket 11, others under 3 | 292 objects, 60.9 MB |
| `mahadi-labs-staging` | ListObjects 167 (hourly sweep), HeadBucket 6 | empty |

### Edge requests by path (zone `mahadi.net`, host `pylabs.mahadi.net`)

36,414 requests in 7 days (adaptive sampled counts). Production served the old URLs, so `/lesson/*`, `/lab/*` and similar answered 200 there; on this branch they are 308 redirects.

| Group | Requests | What it is |
| --- | --- | --- |
| Scanners and probes (`/.env`, `/wp-*`, `/.git*`, `/backup`) | about 2,900 | 403 from edge rules or 404. No D1 (guest, no cookie). |
| `/cdn-cgi/rum`, `/cdn-cgi/challenge-platform` | 826, 356 | Web Analytics beacon and Turnstile. Never reach the Worker. |
| Static assets (`/_next/static`, fonts, vendor, images) | about 7,700 | Mostly edge cache hits. No D1. |
| `/lab/*`, `/lesson/*`, `/module/*`, `/quiz/*`, `/exam/*`, `/course/*`, `/cheatsheet/*`, `/certificate/*`, `/practice/*` | 6,266 | Old URLs, mostly crawlers. 308 handlers on this branch, no D1. |
| `/reference/*` | 2,613 | Content pages, no page D1. |
| `/signin`, `/signup` | 1,836, 1,799 | Almost all guest GETs (crawlers). No D1 without a cookie. |
| `/api/auth/google` | 1,428 | GETs, mostly crawlers. Each cost one D1 rate-limit UPSERT on production; on this branch a GET only redirects to `/signin` (no D1) and the button posts. |
| `/` | 1,334 | Home. |
| `/leaderboard` | 892 | Guest-readable, D1 on every visit. |
| `/playground` | 800 (52 POST) | POSTs are Run logs and saves. |
| `/courses`, `/quizzes` | 739, 645 | Hubs. |
| `/robots.txt` | 847 | 245 ended 504 on production (Worker Cache API path). Static file on this branch. |
| `/docs`, `/privacy`, `/terms`, `/certificate/verify` | 412, 392, 379, 386 | Content, no page D1. |
| `/api/telemetry` | 215 POST | 116 refused with 403. |
| `/xp`, `/files`, `/dashboard`, `/account`, `/review`, `/achievements`, `/search`, `/notes`, `/flashcards` | 207, 122, 102, 86, 71, 64, 63, 51, 51 | Signed-in pages (guests see a sign-in prompt or redirect). |
| `/admin*` | about 230 | Operator. |

## The cost every page shares

| Part | Guest (no session cookie) | Signed-in learner |
| --- | --- | --- |
| Middleware, CSP nonce, theme, font scale and motion cookies | No D1 | No D1 |
| Session lookup (`currentUser`, React-cached per render) | None. A stale or invalid cookie costs one query that finds nothing. | 1 query, sessions JOIN users, about 1 R (P) |
| Activity stamps (at most once per 5 minutes) | - | 1 batch of up to 2 UPDATEs: session row about 2 W, users row about 3 W (P). The session UPDATE also slides a learner's expiry. |
| Header XP badge (`learningTotalsFor`, cached per request) | - | 1 query, about 2 R (P) |
| Font preferences | - | 1 query, 1 R (P), only when the font-scale cookie is missing |
| One-time messages | - | Nothing unless `users.pending_messages > 0`; then the browser posts `claimMyMessages` once (see Actions) |
| Admin layout | - | Admins only: pending recovery 1 R, feedback count 1 R, open reports 1 R, `globalStorageStatus` (4 one-row queries, about 4 R, P) |

So a guest page render costs 0 D1 queries unless the page itself reads, and a signed-in render starts at 2 queries and about 3 R, plus up to 5 W once every five minutes.

## Shared helpers, per call

| Helper | Queries | Rows |
| --- | --- | --- |
| `progressSnapshot` (all of a learner's progress) | 5 in parallel: lesson states, practice summary, exercise records, quiz bests, streak (XP comes from the header's cached totals) | about 35 R (P: 12 + 6 + 7 + 6 + 3) |
| `progressFor` (one page's lessons, quizzes, exercises) | 1 to 4 IN-list queries | rows matched only, about 5 to 30 R (S) |
| `exerciseProgress` (Lab pages) | 2 | about 13 R (P) |
| `quizBestFor` | 1, primary key | at most 1 R (P) |
| `boardStanding` (viewer on a board) | viewer row 1 query plus the board's stored snapshot 1 query (cached per request per board) | about 3 R (S) |
| Stored board rebuild, first visit of each UTC hour, per board | conditional UPDATE with the rank query, then 2 small writes and a prune | all-time about 59 R on staging (grows with eligible learners), season boards 3 to 4 R, 2 W (S) |
| `reviewStats` / `assessmentReviewStats` | 1 | about 1 R per review card the learner holds (E). Production, with the old `json_each` join: about 61 R a card (X: 104 cards 6,345 R; P average 298). |
| `dueAssessmentReviews` | 1, LIMIT 20 | about 1 R per due card read, in due order from `review_due_idx` (E) |
| D1 rate-limit check (`checkRateLimit`) | 1 UPSERT, a second read only when blocked | about 1 R, 3 W (P: 1,960 runs, 2,509 R, 5,331 W) |
| Edge rate-limit check (`LEARNER_IP_LIMITER`, `LEARNER_ACCOUNT_LIMITER`) | Workers binding, no D1 | 0 |

Rate limits by action: the per-IP budget of `learning`, `playground`, `messages` and `preferences`, and the per-account budget of `playground`, `messages` and `preferences`, use the edge bindings. Every other budget is a D1 UPSERT: the `learning` account budget, and both budgets of sign-in, sign-up, recovery, SMS, OAuth, feedback, telemetry, files, admin, profile and flashcards ([rate-limit.ts](../src/lib/rate-limit.ts)).

## Page renders (GET)

Add the shared cost above. "Guest" assumes no session cookie.

| Page | Guest | Signed-in, extra beyond the shared cost |
| --- | --- | --- |
| `/` | 0 | `progressSnapshot`: 5 q, about 35 R |
| `/courses` | 0 | `progressSnapshot`: 5 q, about 35 R |
| `/courses/[course]` | 0 | `progressSnapshot` + certificate lookup: 6 q, about 36 R |
| `/courses/[course]/[module]` | 0 | `progressFor` (module lessons, quizzes, exam, exercises): up to 4 q, about 10 to 30 R |
| `/courses/[course]/[module]/[lesson]` | 0 | `progressFor` (module lessons, this lesson's quiz): 2 q, about 5 R. Then the browser posts `viewLesson` (see Actions: about 3 R, 6 W). Content-only lessons skip both. |
| `/labs`, `/labs/[course]` | 0 | `progressSnapshot`: 5 q, about 35 R |
| `/labs/[course]/[module]`, `/labs/[course]/[module]/[lesson]` | 0 | `exerciseProgress`: 2 q, about 13 R |
| `/quizzes`, `/quizzes/[course]`, `/quizzes/[course]/[module]` | 0 | `progressSnapshot`: 5 q, about 35 R |
| `/quizzes/[course]/[module]/[lesson]` | 0 | `quizBestFor`: 1 q, at most 1 R |
| `/quizzes/[course]/[module]/exam` | 0 | `progressFor`: 2 q, about 5 to 15 R |
| `/quizzes/[course]/final-exam` | 0 | `progressSnapshot`: 5 q, about 35 R |
| `/quizzes/[course]/placement-exam` | 0 | `quizBestFor`: 1 q, at most 1 R |
| `/leaderboard` (default: this season, all courses) | `closedSeasons` 1 R + 4 stored boards (season overall + 3 courses) 4 R: 5 q, 5 R. The first visitor of each hour also rebuilds each stale board (4 conditional UPDATEs plus 4 small writes, about 20 R, 8 W on staging). | + viewer row on the season board: 1 q, about 2 R |
| `/leaderboard?season=all-time` | 1 board + `closedSeasons`: 2 q, 2 R; hourly rebuild about 59 R (S) | + viewer row 1 q (XP from the header cache) |
| `/leaderboard?season=<closed>` | archive board 1 q (about 20 R) + `closedSeasons` | + archive rank 1 q + season XP 1 q, about 2 R |
| `/dashboard` | redirect to sign-in, 0 | `progressSnapshot` 5 q (35 R), season standing 2 q (3 R), daily goal 1 q (1 R; the goal comes from the session's users row), `reviewStats` 1 q (1 R per card), providers 1 q, security questions 1 q, then streamed heatmap 1 q (6 R, P) and recent quizzes 1 q (4 R, P): about 13 q, 50 R + 1 R per review card |
| `/xp` | sign-in prompt, 0 | streak 1 q (3 R), all-time standing 2 q, season standing 2 q, season badges 1 q (2 R), XP history 1 q (9 R), XP by source 1 q (2 R): 8 q, about 25 R |
| `/achievements` | sign-in prompt, 0 | all badge stats: 4 snapshot parts (34 R) + `reviewStats` (1 R per card) + note count 1 R (no Playground count: Tinkerer is retired), then the badge INSERT (18 R, 1 W per new badge, P) and the earned list 1 q: about 10 q, 55 R + 1 R per card |
| `/review` | redirect to sign-in, 0 | `reviewStats` + `dueAssessmentReviews`: 2 q, about 1 R per card plus 1 R per due card read (E) |
| `/notes` | redirect, 0 | note list: 1 q, 1 R per note |
| `/files` | redirect, 0 | outgoing shares (34 R, P), own files (13 R, P), files shared with me (1 R, P), bytes used (1 R), upload admission (3 R): 5 q, about 50 R. For the admin, files shared with me reads 693 R (P). |
| `/account` | redirect, 0 | password presence, providers, security questions, active sessions (4 R, P), streak (3 R), storage summary: 6 q, about 12 R (totals from the header cache) |
| `/playground` | 0 | Blank editor: 0. With `?file=<id>`: file row 1 q, access check (0 for the owner), Class B read counter 1 q (4 R, 1 W, P), then one R2 GET. Rate limits on the edge. Since 2026-12-21 the page renders no gallery: near the end of the page the browser asks `GET /api/gallery` once (the approved-gallery query, about 1 q), which the Worker answers from its 5-minute copy for signed-out visitors. |
| `/certificates` | redirect, 0 | `progressSnapshot` + 3 certificate lookups: 8 q, about 38 R |
| `/certificates/[course]` | redirect, 0 | `progressSnapshot`; when the course and final are complete, `issueCertificate` (read, then INSERT the first time, E: about 3 q, 20 R, 3 W) |
| `/certificate/verify/[id]` | 1 q, at most 1 R (malformed id: 0) | same |
| `/cheatsheets`, `/cheatsheets/[course]/[module]`, `/reference`, `/reference/[category]`, `/reference/[category]/[id]`, `/guide`, `/privacy`, `/terms`, `/search`, `/flashcards`, `/certificate/verify`, `/signin`, `/signup`, `/forgot` | 0 | 0 (sign-in pages redirect a signed-in learner) |
| Old URLs (`/lesson/*`, `/lab/*`, `/quiz/*`, `/exam/*`, `/module/*`, `/course/*`, `/cheatsheet/*`, `/certificate`, `/certificate/[courseId]`, `/practice/*`) | 308, no layout, 0 | 0 |
| `/admin` | refusal card, 0 | admin layout + overview (P about 448 R) + `adminStorageTotals` (files total, and the admin-share count at 1 R per share: P 172 R) |
| `/admin/learners` | 0 | list (P about 348 R) + count (P about 115 R) |
| `/admin/users/[id]` | 0 | about 13 profile reads + heatmap |
| `/admin/activity`, `/admin/feedback`, `/admin/files`, `/admin/reports`, `/admin/recovery`, `/admin/notifications` | 0 | P: activity 200 R, files list plus shared list 693 R, recovery 87 R, others under 20 R |

## Server Actions (POST)

Every action request pays the session lookup again (1 q, about 1 R, possibly the 5-minute stamp batch). An action that calls `revalidatePath` on the page the learner is viewing also re-renders that page in the same response, so its page row above is paid again.

| Action | Who and when | D1 beyond the session | Other calls |
| --- | --- | --- | --- |
| `viewLesson` | Signed in, once per lesson page load | learning account limit (D1, 1 R, 3 W) + lesson view upsert that sets only `viewed_at` (E about 2 R, 3 W; P 12 R, 12 W with the old upsert): 2 q, about 3 R, 6 W | - |
| `touchLesson(id, true)` (Mark complete) | Signed in, click | account limit + completion upsert + XP ledger insert (P 56 R, 14 W) + activity row (P 6 R, 5 W) + badge check (1 q, more only for open badges) + the module's lesson states (`progressFor`, 1 q, about 5 R): about 8 q, 100 R, 35 W | Revalidates the lesson page: its render runs again |
| `beginQuiz` | Signed in, Start | account limit + question snapshot write once per curriculum revision per isolate (P 98 R, 2 W) + issued attempt insert (P 8 R, 5 W): 2 to 3 q, about 10 to 110 R, 8 W | - |
| `submitQuiz` | Signed in, Submit | account limit, issued attempt 1 R, question snapshot read (one seek per question on this branch, E about 10 to 30 R; P 784 R with the old JOIN), one batch: quiz attempt (P 50 R, 17 W), ledger awards (P 66 R, 14 W each), finalize, missed questions into review; stored result 2 R; lesson completion when a lesson quiz passes; badge check: about 12 to 18 q, 200 to 300 R, 40 to 60 W | No revalidation; the quiz page marks progress views to refresh on the next visit |
| `submitExercise` | Signed in, Lab submit | account limit + practice attempt (P 30 R, 8 W) + exercise record (P 27 R, 4 W) + badge check on first solve + this exercise's record (`progressFor`, 2 q, about 2 R): about 6 q, 65 R, 15 W | - |
| `checkLabTrace` | Signed in | account limit + exercise record + badge check on first solve: about 4 q, 30 R, 7 W | - |
| `checkLabTaskAsGuest`, `checkLabTraceAsGuest` | Guest, Lab check | per-connection limit only (about 1 q, 1 R, 3 W); no learning write | - |
| `revealExerciseHint`, `revealExerciseSolution` | Signed in, click | account limit + record upsert (P 27 R, 2 to 3 W): 2 q, about 28 R, 6 W | - |
| `revealLessonSecret` | Signed in, click (guests get a message, no request) | account limit: 1 q, 1 R, 3 W | - |
| `revealFlashcardAnswer` | Guest or signed in, each card flip | Guest: IP limit 1 q (1 R, 3 W). Signed in: IP + account limits, 2 q (2 R, 6 W). | - |
| `submitReview` | Signed in, each review answer | account limit + card read 1 R + card update (E 1 R, 3 W) + badge check (adds `reviewStats`, 1 R per card, while a review badge is open) | No revalidation; the review session keeps its own deck and marks progress views to refresh on the next visit |
| `getMyNote` | Signed in, opening the notes dock | 1 q, at most 1 R (P). No rate limit. | - |
| `updateNote` | Signed in, Save in the dock | account limit + insert (S 8 R, 3 W) or update (E 1 R, 2 W); a new note adds the note-badge check (2 q) | No revalidation; the notes dock and list mark progress views to refresh on the next visit |
| `updateDailyGoal` | Signed in | account limit + users UPDATE (E 1 R, 3 W) | No revalidation; the goal form refreshes its own page |
| Playground Run | Nobody (removed 2026-12-09) | 0: a Run sends no request to the app. Production `main` still posts `logPlaygroundRun` (activity insert P 6 R, 5 W, plus run count 1 R) for every Run. | Runner Worker only |
| `savePlaygroundFile` | Signed in, Save or Ctrl+S (no autosave) | name lookup or file row, reservation (P 38 R, 18 W), finalize (P 19 R, 11 W) and ledger rows: about 6 to 8 q, 70 R, 35 W | 1 R2 PUT (Class A); old version queued for cleanup |
| `loadPlaygroundFile` | Signed in, Open a file | as `/playground?file=` above | 1 R2 GET (Class B) |
| `listPlaygroundFiles` | Signed in, Open dialog | 1 q, 1 R per own file | - |
| `claimMyMessages` | Signed in, only when a message waits | claim UPDATE with RETURNING + pending count UPDATE (E about 4 R, 4 W per message). Limits on the edge. | - |
| `saveFontPreferencesAction` | Signed in, font-size click (guests send nothing; the browser writes the cookie) | upsert (P 1 R, 1 W); limits on the edge. | - |
| `signOut` | Signed in | session delete (P 1 R, 1 W) | Revalidates the whole layout |
| `submitFeedback` | Guest or signed in | feedback limits (D1, 1 or 2 UPSERTs) + daily budget + insert (E about 4 q, 5 R, 10 W) | - |
| `signIn` | Guest | login IP + account limits (2 q, 2 R, 6 W), identity lookup 1 to 2 q, password check (PBKDF2, CPU heavy), session insert (P 2 R, 5 W) + user read, activity row (6 R, 5 W): about 7 q, 12 R, 16 W | Turnstile Siteverify (outbound) |
| `signUp` | Guest | signup limits, username lookup, user insert (S 8 R, 16 W), password hash, activity, session: about 7 q, 20 R, 30 W | Turnstile Siteverify |
| Recovery, phone, profile, security questions, password change | Guest or signed in | each pays its D1 limits (1 R, 3 W each) plus 2 to 6 small queries | SMS provider when phone recovery is enabled |
| Admin actions | Admin | admin limit (D1) + recent-auth check + the change + activity row | Revalidate admin paths |

## API routes and the Worker entry

| Route | Guest | Signed in | Notes |
| --- | --- | --- | --- |
| `POST /api/auth/google` (the Google button form) | OAuth IP limit: 1 q, 1 R, 3 W; sets flow cookies; 303 | Link mode adds the session and recent-auth checks | Crawlers do not submit forms. A `GET` (old link, crawler) only answers 303 to `/signin` or `/account`: 0 D1. Production drew 1,428 crawler GETs in 7 days on the old link. |
| `GET /api/auth/google/callback` | limit, token exchange and JWKS (outbound), user upsert (P 3 R, 7 W), session insert, activity row | same, or account link | - |
| `GET /api/files/[id]` | 401 | files limits (2 D1 UPSERTs), file row, access check, read counter (P 4 R, 1 W), then 1 R2 GET (none on 304 or a refused range) | - |
| `POST /api/files/upload` | 401 | files limits, reservation, R2 PUT, finalize: like `savePlaygroundFile` per file | - |
| `POST /api/telemetry` | telemetry IP limit + global limit (2 UPSERTs) + metrics upsert (P 1 R, 1 W): 3 q, 3 R, 7 W | + account limit | 215 in 7 days |
| `GET /api/health` | liveness: 0 | - | `?ready=1` (operator bearer): 14 one-row probes plus metrics and storage reads |
| `GET /api/certificate/verify/[id]` | 1 q, at most 1 R | same | - |
| `/robots.txt` | static asset on this branch, no Worker | - | was a Worker route with the Cache API on production |
| `/sitemap.xml` | Worker, bundled curriculum, 0 D1 | - | 80 in 7 days |
| Scanner paths, auth aliases, favicon | Worker fast paths before Next, 0 D1 | - | - |

## Hourly maintenance (cron, `POST /api/internal/maintenance`)

One run an hour (24 a day). The midnight UTC run is gone; the first run after midnight finalizes the previous day through catch-up.

| Step | Queries | Rows, per run |
| --- | --- | --- |
| Storage sweep: Class A admission, cursor, one R2 LIST of 100 objects, one `json_each` existence check for the whole page, queue and delete work | about 8 | admission 23 R, 6 W (S); existence check about 1 R per listed object (E, was 95 one-row queries a run on production); reservation cleanup 12 R (S); cursor 1 R, 1 W |
| Feedback, rate-limit, metrics, feedback-budget, abandoned assessment and expired session prunes | 6 | about 2 R each, writes only for rows removed |
| Daily stats for today, then catch-up | 3 to 4 | 2 R, 1 W, then the pending-days read 31 R (P and S) |
| Lease claims, releases and prune | 4 to 6 | 1 R, 1 W each |
| Season close check | 1 | about 1 R; the close itself runs once a season |
| Total | about 25 q | about 100 to 200 R, 10 to 15 W, 1 R2 LIST (Class A) |

That is about 2,400 to 4,800 R and 240 to 360 W a day, under 0.1% of the read allowance.

The GitHub monitor can also call `GET /api/health?ready=1` every two hours when it is configured.

## Calls outside the app Worker

| Call | When | Cost to this account |
| --- | --- | --- |
| Python runner Worker and its ASSETS | A runnable editor mounts (prewarm) and each Run | Worker requests (1,895 in 7 days), no D1 or R2 |
| Turnstile Siteverify | Sign-in, sign-up and recovery submissions | Outbound subrequest |
| Google OAuth token exchange and JWKS | Google sign-in or link | Outbound subrequests |
| SMS provider | Phone verification or recovery, when enabled | Outbound subrequest, paid per message |
| Cloudflare Web Analytics beacon | Every page view, when the token is set | `/cdn-cgi/rum`, never reaches the Worker |
| Cache purge (operator script) | Manual | Cloudflare API |

## CPU time against the Workers Free 10 ms limit

Workers Free allows 10 ms of CPU per HTTP request and per Cron Trigger. Waiting on D1, R2 or `fetch` does not count. Each isolate tolerates occasional overruns; when an isolate runs over consistently, Cloudflare terminates its requests at the limit (`exceededCpu`, HTTP 503). Source: the production request log (`pylabs-logs.req_log`, written by the tail logger), 5,839 requests from 2026-12-05 16:15 to 2026-12-08 16:42 UTC. Production ran `main`.

- 4,622 of 5,839 requests (79%) used more than 10 ms. CPU p50 69 ms, p90 470 ms, p99 801 ms, max 1,435 ms.
- 32 (0.5%) were terminated, every one at 10 to 34 ms: `POST /playground` 22 of 48, `GET /` 6, `GET /courses` 2, `GET /lab` 1, `GET /playground` 1. 12 more were cancelled by the client.

| Kind of request | Routes and CPU p50 (p90), ms | Over 10 ms | Terminated |
| --- | --- | --- | --- |
| Cold isolate, or the first hit of a route in an isolate (loads the 13.8 MB server bundle or that route's code) | crawler hits on lessons, reference, old URLs, sign-up: 250 to 400 | almost all | none |
| Signed-in page renders on a running isolate | `/dashboard` 24 (86), `/leaderboard` 17, `/xp` 16, `/files` 16, `/account` 14, `/courses` 13, `/playground` 13, `/review` 12, `/notes` 10, `/achievements` 10, admin pages 9 to 21 | about half to three quarters | 4 (`/`, `/courses`, `/lab`, `/playground`) |
| Server Actions | Playground Run log and save `POST /playground` 10 (24); lesson view and completion `POST /lesson/*` 21 (38); Lab `POST /lab/*` 16 (19); quiz start and submit `POST /quiz/*` 35 (39), `POST /exam/*` 42 (144); flashcard flip 20 (26); `POST /` 21; Drive `POST /files` 51 (62); account 32 | nearly all | 22, all `POST /playground` |
| Password hashing (PBKDF2, 600,000 rounds) | `POST /signin` 369 (415), `POST /signup` 82 to 116 | all | none (low volume) |
| First use of a content index in an isolate | `/search` about 300 (builds the search index from every lesson), `/sitemap.xml` 121 to 141, `/reference/[category]` 300 to 500 | all | none |
| API routes | `GET /api/auth/google` 160 (283), `POST /api/telemetry` 43 (222), `GET /api/files/[id]` 37 (72), `POST /api/files/upload` 20 to 38 | all | none |
| Hourly cron (maintenance) | 241 to 252 p50, max 427, 75 runs | all 75 | none |
| Under 10 ms | favicon and scanner fast paths 0 to 1, warm old-URL 308 handlers (`/practice/*`) 3 to 6 | - | - |

Why Playground is the one that fails: every Run posts a Server Action costing 10 to 24 ms, and a learner running code again and again keeps one isolate over the limit, so its requests are cut at exactly 10 ms (all 22 at 10 to 12 ms CPU, 11 to 18 ms wall). This branch stops every Run post, guest and signed-in (owner, 2026-12-09); `POST /playground` is now only Save, Open and the file list. The owner chose to stay on Workers Free and accept the remaining terminations: the 10 page loads of the 32, and any saves among the 22 `POST /playground` (the log does not say which action each was). A Next page render or Server Action rarely fits in 10 ms; only plain route handlers that render nothing (the 308 redirects) do. Workers Paid sets the limit to 30 s of CPU by default.

## Findings, largest first

1. **Tail logger.** `pylabs-tail-logger` and its `pylabs-logs` D1 wrote 167,104 rows in 8 days, six times the app database, and 79% of the account's peak-day writes. This branch stops using it; the deployed Worker and database still run until an operator deletes them.
2. **Review statistics scale with cards times lessons.** `reviewStats` joins the learner's review cards with a `json_each` of all 60 lessons, so it reads about 61 rows per card (X: 6,345 R for the learner with 104 cards). It runs on `/dashboard`, `/review`, `/achievements`, in badge checks after a review answer, and again when `submitReview` re-renders `/review`. `dueAssessmentReviews` uses the same join. Reading the learner's cards by index and checking the revision in code would read one row per card. The earlier note "reads only the learner's rows, left as is" was wrong. Fixed on this branch (suggestion 4).
3. **A lesson view writes about 12 rows.** The view upsert lists `completed` and `completed_at` in its SET clause (to reset a completion when asked), so SQLite fires every `AFTER UPDATE OF completed` trigger on each view even when nothing changes (P: 12 R, 12 W per view). A view-only UPDATE of `viewed_at` fires only the daily-activity trigger. Fixed on this branch (suggestion 5).
4. **Crawlers on the Google sign-in link.** `/api/auth/google` drew 1,428 requests in 7 days, each a D1 rate-limit UPSERT (about 3 W, so about 600 W a day). `robots.txt` already disallows `/api/`; these clients ignore it. An edge rule or a POST button would stop the D1 write. Fixed on this branch with a POST form (suggestion 3).
5. **CPU.** 79% of production requests exceed the 10 ms Free limit and 0.5% are terminated, mostly Playground Runs; see [CPU time](#cpu-time-against-the-workers-free-10-ms-limit). Over 7 days Cloudflare counted 953 `exceededResources` (3.7%), 899 of them on 2026-12-01.
6. **Guest flashcard flips write D1.** Each flip pays a D1 IP UPSERT (about 3 W). AGENTS.md keeps the flashcard budgets on D1 on purpose (exam answer collection), so this stays unless the owner decides otherwise.
7. **Small leftovers.** `dailyGoalProgress` re-read the users row the session already loaded (1 R per dashboard view; fixed on this branch, suggestion 8). `SELECT 1 AS consistency_barrier` ran 1,755 times in 7 days on production: 0 rows, but one round trip after each write that is followed by a display read.

Removed by this branch compared with production (production figures, 7 days): the leaderboard name lookups by `user_id IN (...)` (about 32,000 R), the hourly `leaderboard_cache` rebuild (about 11,400 R, 4,600 W), the per-object orphan check (15,935 queries), the notification feed and unread count on every signed-in page, and the quiz-submit snapshot scan (13,328 R).

## Suggestions, largest saving first

Weekly figures are production (P, 7 days), against the app database's 196,243 R and 15,990 W that week. Checked against the code on this branch on 2026-12-08; nothing below is changed yet.

| # | Change | Saves | Effort, and who decides |
| --- | --- | --- | --- |
| 1 | Deploy this branch to production, then delete the `pylabs-tail-logger` Worker and the `pylabs-logs` D1 (export `req_log` first if the CPU evidence should be kept). | About 146,000 W and 25,700 Worker requests a week (167,104 W in 8 days), plus this branch's removals above (about 57,000 R and 4,600 W a week). | Operator. Deleting the database cannot be undone. |
| 2 | Move the account to Workers Paid. | Ends the `exceededCpu` terminations on every route at once (32 in 3 days of the request log, 953 `exceededResources` in 7 days). No Next page render or Server Action reliably fits 10 ms, so no code change gets the site under the Free limit. | Owner, no code. Not taken (2026-12-09): the owner stays on Workers Free, accepts the remaining terminations, and removed the per-Run log instead. |
| 3 | Done on this branch (POST form). Stop crawlers on `GET /api/auth/google`. A WAF custom rule that blocks `cf.client.bot` on that path stops verified crawlers; making the Google button a POST form stops every crawler. | 1,428 of the week's 1,960 rate-limit UPSERTs (P 2 W each): about 2,900 W a week, 18% of app writes. | Small. The WAF rule is dashboard only; the POST form changes the start route and the button. |
| 4 | Done on this branch, with a per-card `json_extract(?, '$."<lesson id>"')` revision check instead of a join (1 R per card, and the due list keeps its `(user_id, due_at)` index). First idea: put `json_each` outside in `assessmentReviewStats` and `dueAssessmentReviews` (`FROM json_each(?) c CROSS JOIN review_items r ON r.user_id=? AND r.lesson_id=c.key AND r.curriculum_revision=c.value`), the pattern quiz submit already uses on this branch. Each lesson becomes one seek on `review_stable_question (user_id, lesson_id, question_id)`. | 43 runs a week at 298 R (12,814 R, 6.5% of app reads) drop to about 60 R plus one per card (E): about 11,000 R a week. The 104-card learner goes from 6,345 R to about 165 R (E). | Small, `src/lib/assessment.ts` only. Check the plan on D1 before merging. |
| 5 | Done on this branch. Give a plain lesson view its own upsert that sets only `viewed_at`, and keep the `CASE` form for `completed === false`. Then the 0031 `learning_lesson_update` and 0015 `summary_target_lesson_update` triggers stop firing on views; `summary_day_lesson_view` still feeds the streak. | 12 W to about 3 W per view (E): about 540 W a week at 60 views, growing with learners. | Small, `markLessonViewed` in `src/db/queries/learning.ts`, no migration. |
| 6 | Done on this branch. After Mark complete and a Lab submit, return the module's slice (`progressFor`) instead of the full `progressSnapshot`. | About 30 R per completion and per Lab submit (E). | Small. Check what each client reads from the result first: the lesson client reads only the module's lessons. |
| 7 | Skipped by the owner (2026-12-08). Generate `sitemap.xml` at build as a static file, as this branch did for `robots.txt`. | 121 to 141 ms CPU each time an isolate serves it (80 requests a week), and one Worker request each. | Small. |
| 8 | Done on this branch. Pass the session's users row to `dailyGoalProgress`. | 1 R per dashboard view. | Trivial. |

Left as they are, on purpose:

- Guest flashcard flips keep their D1 IP budget: AGENTS.md keeps the flashcard budgets exact.
- Guest leaderboard reads (5 R a visit) and the hourly board rebuild (about 20 R) are already small.
- The hourly cron (about 150 R and 12 W a run) finished all 75 logged runs.
- Old-URL 308 handlers stay in `route.ts` by AGENTS.md rule; crawlers drop the old URLs as they re-index.
- `SELECT 1 AS consistency_barrier` reads 0 rows and is what lets a display read after a write see that write.
- The 172 R admin-share count on `/admin` and `/admin/files` grows with admin shares only, and admins visit rarely.
