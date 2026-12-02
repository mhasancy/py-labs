# Server and storage call inventory

## Audit tasks

- [x] Check unused server exports against runtime, operator and test consumers.
- [x] Verify unnecessary live calls against their SQL, memoization and returned fields.

- [x] Trace page renders, shared layouts and conditional reads.
- [x] Trace handlers, Server Actions and browser requests.
- [x] Trace storage, provider and scheduled work.
- [x] Cross-check the inventory against route and implementation files.

Verification pass against commit 8fa75d6 (Claude Code):

- [x] Re-check the driver boundary, session lookup and shared layout reads.
- [x] Re-check each unused and avoidable finding against current source.
- [x] Search for render-time, action and job calls the first pass missed.
- [x] Record new findings and suggestions in this file.

## Implementation tasks (suggestions 1 to 8)

- [x] 1. Lesson view action returns no snapshot (`viewLesson`; `touchLesson` keeps completion).
- [x] 2. Learner notification mutations drop the layout-wide revalidation; the notifications page tells the header bell over BroadcastChannel.
- [x] 3. Achievement sync gated (Playground run-count targets, new notes only, first practice solve), notes counted in SQL, achievements page computes stats once.
- [x] 4. Drive page reads a one-query admission state; `globalStorageStatus` skips the files scan and is request-cached.
- [x] 5. Leaderboard cache rebuild moves from hourly to the daily run.
- [x] 6. Session lookup is one JOIN with one batched throttle write; font preferences read skipped when the scale cookie exists.
- [x] 7. Unread count and learning totals request-cached; account, lesson quiz, placement and lab pages use narrow reads.
- [x] 8. Frequent learner rate limits use the Workers rate-limit bindings (D1 fallback); read replicas not adopted (replication is not enabled, page renders carry no bookmark, and replica reads bill the same).

Estimated effect, counted from source, not measured:

| Path | Before | After |
| --- | --- | --- |
| Signed-in lesson view action | session 2 + rate limit 2 writes + upsert + snapshot 6 | session 1 + rate limit 1 write + upsert |
| Every signed-in render, shared part | 6 reads in 2 sequential steps, up to 2 separate writes | 4 or 5 reads (font read only without the cookie), session in 1 step, up to 1 batched write |
| Notification click | action + full re-render of the current page (about 19 reads on the dashboard) | action only; the bell refetches its feed (about 3 reads) |
| Playground Run | about 16 queries, 2 rate-limit writes | 3 queries (activity insert, run count, session), 0 rate-limit writes; full sync at run 10 only |
| Note autosave of an existing note | about 15 queries | about 5 |
| `/files` storage state | 6 queries incl. a full `files` aggregate | 1 indexed query |
| `leaderboard_cache` rebuild | up to about 48,000 written rows a day | up to about 2,000 |
| `/account`, `/quiz/[lessonId]`, `/exam/placement/[courseId]`, lab pages | 6-query snapshot | 1 to 2 reads |

## Verification pass at 8fa75d6

Source review only; no tests or queries were run. Every row in [Unused and avoidable calls](#unused-and-avoidable-calls) and every export in the unused table below still holds at 8fa75d6. The rows here are additions.

### What one signed-in page costs before its own work

Every signed-in full render waits on this chain: session row, then user row (two sequential primary reads, [sessions.ts:52](../src/db/queries/sessions.ts#L52)), then in parallel font preferences ([font-size.ts:68](../src/app/actions/font-size.ts#L68)), the header's 20-item feed, its unread count and lifetime XP ([site-header.tsx:52](../src/components/shell/site-header.tsx#L52)). That is 6 reads, plus up to 2 separate throttled writes (`sessions.last_seen_at` in [sessions.ts:62](../src/db/queries/sessions.ts#L62) and `users.last_seen_at` in [session.ts:63](../src/lib/session.ts#L63)). Every Server Action pays the session part again, plus 2 rate-limit UPSERTs (IP and account, [rate-limit.ts:62](../src/lib/rate-limit.ts#L62)).

### New avoidable calls

| Live path | Work that can be avoided | Boundary to preserve |
| --- | --- | --- |
| Lesson view | `touchLesson(lessonId)` runs after every signed-in lesson mount ([lesson-client.tsx:69](../src/components/lesson-client.tsx#L69)). It ends with a full `progressSnapshot` (6 queries, [learn.ts:56](../src/app/actions/learn.ts#L56)) that the view call discards (`void touchLesson(...)`). The page render already loaded the same snapshot. | Keep the view upsert and the completion path's returned snapshot. Return no snapshot when `completed` is undefined. |
| Notification read, dismiss, read-all, clear-all | Each calls `revalidatePath("/", "layout")` ([notifications.ts:25](../src/app/actions/notifications.ts#L25)). The installed Next docs say a Server Function revalidation re-renders the viewed path in the action response, so one bell click re-runs the whole current page (about 19 reads on the dashboard). The panel already updates its own state and syncs other tabs by BroadcastChannel. | Keep the write and the cross-tab sync. Admin send/delete actions can keep their revalidation. |
| Playground Run | `logPlaygroundRun` calls `syncAchievements` on every Run ([learn.ts:272](../src/app/actions/learn.ts#L272)): progress snapshot (6), review stats, Playground count, all note bodies, then an INSERT. About 16 queries per Run, up to 120 Runs an hour per learner. | Keep the activity row. Sync only when the new run count reaches a badge threshold. |
| Note autosave | The editor saves 1.5 s after typing stops ([note-editor.tsx:54](../src/components/note-editor.tsx#L54)) and each save runs `syncAchievements` ([learn.ts:246](../src/app/actions/learn.ts#L246)). Editing an existing note can never earn a notes badge. | Sync only when the save created a note. Count notes in SQL instead of loading bodies ([learning.ts:193](../src/db/queries/learning.ts#L193)). |
| Learner Drive page | `/files` uses only `isExceeded` and `resetDateFormatted` ([files/page.tsx:111](../src/app/files/page.tsx#L111)) but runs all 6 storage queries in `globalStorageStatus`, including `COUNT(*), SUM(size) FROM files` over every learner's files ([files.ts:284](../src/db/queries/files.ts#L284)), whose bytes are then replaced by the inventory row ([files.ts:503](../src/db/queries/files.ts#L503)). | A narrow admission-state read (global retained bytes, baseline flag, Class A count). Keep the full status for admin pages. |
| Hourly leaderboard cache | `rebuildLeaderboardCache` deletes and re-inserts up to 1,000 rows every hour ([update-summaries.ts:65](../src/jobs/update-summaries.ts#L65)), up to about 48,000 written rows a day plus index writes. No page reads `leaderboard_cache`; only the readiness probe's `SELECT 1` ([health/route.ts:42](../src/app/api/health/route.ts#L42)) and the unused `getLeaderboardSnapshot`. | Check deployment acceptance and the monitor first. Then retire the step and the probe target, or run it daily. |
| Session lookup | Session row and user row are two sequential round trips on the critical path of every signed-in request; the two `last_seen_at` writes are separate statements. | One JOIN read; one `rawBatch` for both throttled writes. Keep idle, admin-lifetime and `active` checks on primary. |
| Font preferences | One read of `user_font_preferences` on every signed-in render ([layout.tsx:146](../src/app/layout.tsx#L146)), although the scale cookie already gives the first paint its size. | Read only when the cookie is missing, or fold it into the session JOIN. |
| Unread count | `getUnreadNotificationCount` is not request-memoized ([notifications.ts:149](../src/db/queries/notifications.ts#L149)) and counts every broadcast ever sent with two `NOT EXISTS` probes per row, so its cost grows with notification history. | Wrap in `cache()`. Longer term, a per-user read watermark. |
| Account page | Loads the 6-query `progressSnapshot` only to count completed lessons ([account/page.tsx:49](../src/app/account/page.tsx#L49)). `user_learning_totals.completedLessons` is the row the header already reads for XP. | Cache `getUserLearningTotals` per request and read both fields from it. |
| Lab pages | `/lab`, `/lab/[lessonId]` and `/lab/module/[moduleId]` read only `progress.exercises`: 2 of the 6 snapshot branches. | A practice-only helper, or a `parts` option on the snapshot. |
| Admin learner profile | About 13 independent reads after the first `Promise.all` run one after another ([admin.ts:347](../src/db/queries/admin.ts#L347) to [admin.ts:397](../src/db/queries/admin.ts#L397)); `select()` on `exercise_attempts` also returns each attempt's code. | Run them in parallel; select only displayed columns. |
| Admin overview | Six independent reads awaited in sequence ([admin.ts:49](../src/db/queries/admin.ts#L49)); the 30-day and 14-day `daily_activity_stats` reads overlap. | `Promise.all`, and one 30-day read sliced in code. |
| Clear all notifications | Two `rawRun` calls in `Promise.all` ([notifications.ts:192](../src/db/queries/notifications.ts#L192)): two round trips, not atomic. | One `rawBatch`, as the single dismiss already does. |

Render-time writes on GET: `/achievements` runs `syncAchievements` (an INSERT) during render ([achievements/page.tsx:243](../src/app/achievements/page.tsx#L243)) and `/certificate/[courseId]` can issue a certificate during render ([certificate/[courseId]/page.tsx:55](<../src/app/certificate/[courseId]/page.tsx#L55>)). Both are idempotent, and links prefetch only on intent, but a prefetch or crawler of a signed-in session can trigger them.

### Suggestions, in order of value for effort

1. Stop the discarded snapshot in `touchLesson`'s view path.
2. Drop `revalidatePath("/", "layout")` from the four learner notification mutations.
3. Gate `syncAchievements`: Playground only at run-count thresholds, notes only on a new note, and count notes in SQL. On `/achievements`, compute the stats once and pass them to the sync.
4. Give `/files` a narrow admission-state query, and stop `globalStorageStatus` aggregating the `files` table when the inventory row exists.
5. Retire or reduce `rebuildLeaderboardCache` after confirming no operator or monitor depends on the table.
6. Make session lookup one JOIN plus one batched throttle write; skip or fold the font-preference read.
7. Memoize the unread count, and request-cache `getUserLearningTotals` so the header, account and XP surfaces share one read.
8. Narrow snapshot consumers (account, lesson quiz, placement, lab pages) and pass the known daily goal into `dailyGoalProgress`.
9. Parallelize `adminLearnerProfile` and `adminOverview`; use the archive row's XP on closed-season boards; drop the duplicate retry on `/notifications`.
10. Owner decisions, not code tidying: whether display-only snapshot reads on pages may use `rawReadAll` (certificate issuance must stay on primary), and whether high-frequency, non-security budgets (lesson views, preferences, Playground) may move from D1 UPSERTs to the Workers rate-limit binding, which is approximate per location.
11. Delete the unused exports listed below once tests that import them are updated; it saves no queries, only surface area.

## Unused and avoidable calls

Source review of the local redesign-claude working tree, based on commit 600b9d2 with uncommitted changes. An unused export incurs no per-request savings when removed. The following live paths do incur work.

| Live path | Work that can be avoided | Boundary to preserve |
| --- | --- | --- |
| Drive and admin storage | globalStorageStatus calls adminStorageTotals, which counts admin shares even though status discards that value. It aggregates all files for bytes even when the global inventory row supplies retained bytes. It also queries monthly upload bytes solely for fields unused by current pages. On full admin overview/files renders, the layout and page each call globalStorageStatus and the page separately calls adminStorageTotals: three executions of the two-query totals helper. | Share the display data within a render. Keep the missing-inventory fallback, baseline check, retained bytes and atomic upload admission. [Storage queries](../src/db/queries/files.ts#L494) · [Admin layout](../src/app/admin/layout.tsx#L28) |
| Achievements | syncAchievements and achievementProgressStats both read review statistics, Playground run count and all note rows. Both use only the length of the notes array. These three reads lack request memoization. | Compute the inputs once and count notes in SQL. Keep the earned-badge write and its post-write result. The shared progress snapshot already has request caching. [Badge sync](../src/db/queries/learning.ts#L167) · [Page](../src/app/achievements/page.tsx#L77) |
| Admin learner profile | adminLearnerProfile queries a trailing 119-day heatmap. The page ignores that field and queries a separate 120-day heatmap with an explicit start date. The profile also reads full note bodies merely to display their count. | Keep the page's anchored window. [Profile](../src/db/queries/admin.ts#L393) · [Rendered heatmap](<../src/app/admin/users/[id]/page.tsx#L91>) |
| Admin learner deletion | removeUser pages through all file records, accumulates object keys and uses only the array length in an activity message. Cleanup comes from the database deletion path. | Replace enumeration with a count if the audit message needs it. Preserve the deletion queue and its trigger. [Deletion action](../src/app/actions/admin.ts#L104) |
| Notifications | A full signed-in render counts unread notifications in both the header and page. The item-list limits differ (20 and 100), but the unread count is identical. On failure the page invokes the same feed again, including another uncached count. | Share the exact count within the render. Treat the immediate retry as a separate resilience decision. [Page](../src/app/notifications/page.tsx#L27) · [Unread SQL](../src/db/queries/notifications.ts#L149) |
| Lesson quiz and placement exam | Each signed-in page requests the full progress snapshot solely for one best quiz result. Lesson progress, exercise history and streak are unnecessary for that result. | Query the current user's quiz best by scope and target. The module and final exams also display broader progress checks. [Lesson quiz](<../src/app/quiz/[lessonId]/page.tsx>) · [Placement](<../src/app/exam/placement/[courseId]/page.tsx>) |
| Dashboard and admin learner profile | dailyGoalProgress reads the user again for the daily goal. Both callers already hold that user's goal. | Pass the known goal and retain the query for today's activity. [Goal helper](../src/db/queries/analytics.ts#L459) |
| Account | hasPassword loads a whole user row again after session resolution already loaded it. The account page only needs a boolean. | Derive a server-side boolean during the first lookup or use a narrower projection. Keep credential material out of client props. [Password presence](../src/db/queries/auth.ts#L569) · [Session resolution](../src/db/queries/sessions.ts#L52) |
| Closed-season leaderboard | When the learner appears in the returned archive rows, the page uses that row's rank but separately queries season XP. Closed-season archive XP is immutable and equals the summary. | Use the returned XP on that branch and retain the fallback for learners outside the displayed rows. A live board can have an older snapshot. [Archive branch](../src/app/leaderboard/page.tsx#L97) |
| Hourly maintenance | rebuildLeaderboardCache claims a lease, deletes the cache and repopulates up to 1,000 rows. The live leaderboard reads other sources. The readiness probe checks the table; the snapshot reader has test consumers. | Candidate for retiring an operational contract. Verify external readers, deployment acceptance and smoke tests before changing the job. [Rebuild](../src/jobs/update-summaries.ts#L65) · [Snapshot reader](../src/db/summary-queries.ts#L76) |

Two live calls to invalidateLeaderboardCache execute an empty function. They occur after quiz submission and when changing leaderboard visibility. Removing these calls would save zero D1 queries. [Implementation](../src/db/queries/analytics.ts#L182)

### Server exports with no current application caller found

| Area | Exports |
| --- | --- |
| Server Actions | updateRole, uploadFile (FormData action), toggleTheme, auth.ts signOut wrapper, learn.ts submitQuiz wrapper. The UI uses the upload HTTP handler, explicit theme setter, lean sign-out module and issued-quiz module. Some older actions still have tests. |
| Analytics, admin and summaries | adminUserDetail, latestLessonCompletionAt, getUserTotalXP, getUserCompletedLessons, getDailyStats, getLeaderboardSnapshot, incrementUserTotals. |
| Accounts and recovery | burnRecoveryCode, consumeAdminRecoveryGrant, pruneExpiredSessions, setUserPassword, setUserVerifiedPhone, countUsers. Maintenance has its own bounded session expiry SQL. |
| Files and R2 | insertFile, updateFileContent, recentUserUploadsCount, putObject, objectExists. The last helper implements R2 HEAD. Production uploads use reservations and putObjectAtKey. |
| XP and notifications | awardXpImprovement, xpPaidForKeys, ensureVersionNotification. The release-notification helper has tests but no application caller to create a notification through it. |
| Retired assessment interfaces | recordExercise, recordQuiz, queueMissedQuestions, dueReviews, gradeReview. These compatibility functions reject calls before touching D1. |
| Driver lifecycle and test support | runWithDatabaseBinding, isD1Active, closeLocalDb have no identified live site caller. |

The public curriculum and certificate verification APIs can have external consumers. The cache purge has an operator script, and readiness has a scheduled monitor. A source search cannot establish zero external traffic. No duplicate R2 GET, PUT or DELETE was identified on the successful storage paths reviewed.

## Reading a page request

This inventory follows the working tree on 2026-12-02. A page row describes the extra work its body or streamed sections request. Add the shared layout work below when Next renders that layout. A client navigation can reuse a mounted layout, prefetch a server payload, or refresh a page. A URL visit, a React render, a query helper and a billed D1 row read are different units.

- **Every full HTML page render** reads cookies and headers for session, theme, font scale, motion and CSP. Without a session cookie, `currentUser()` returns before touching D1. With a cookie, it looks up the session and user on primary. A valid session can also correct a stale role or update last activity after five minutes. React caches the user within the render. [Root layout](../src/app/layout.tsx) · [Session](../src/lib/session.ts)
- **Every signed-in full page render** can also read stored font preferences, the header's 20-item notification feed, its independent unread count, and lifetime XP. A content-only page body still inherits this work. [Header](../src/components/shell/site-header.tsx) · [Font preferences](../src/app/actions/font-size.ts) · [Feed queries](../src/db/queries/notifications.ts)
- **Every admin layout render for an admin** also requests pending recovery, feedback and open file-report counts plus global storage status. That last helper requests monthly upload bytes, Class A operations, storage totals, retained bytes and baseline state, and resolves the storage binding to name the backend. The overview and files pages also request global storage status themselves. [Admin layout](../src/app/admin/layout.tsx) · [File queries](../src/db/queries/files.ts)
- **Progress snapshot** below means six parallel branches for one user: lesson progress, practice progress, exercise records, quiz bests, lifetime XP and streak. The snapshot is request-memoized. Some branches have their own helpers. A page that makes one snapshot call can read many rows. [Snapshot implementation](../src/db/queries/analytics.ts)
- **Database routing.** The Worker establishes request-local D1 context. Primary handles authoritative operations. Display helpers using `rawReadGet` or `rawReadAll` can use the request's D1 session. A write resets the display cursor. D1 session setup itself does not execute SQL. Standalone local runs can use SQLite. [Worker](../custom-worker.mjs) · [Driver](../src/db/client.ts) · [Session routing](../src/db/database-session.ts)

## Page renders

| Page source | Additional work at render time |
| --- | --- |
| [`/`](<../src/app/page.tsx>) | Signed in: progress snapshot for the next lesson and course map. |
| [`/account`](<../src/app/account/page.tsx>) | Requires sign-in. Password presence, linked providers, security questions, active sessions, progress snapshot and file storage summary. |
| [`/achievements`](<../src/app/achievements/page.tsx>) | Signed in: syncAchievements reads progress, review, Playground and notes and can persist earned achievements. Then combines the bundled catalog with earned state and progress statistics for display. |
| [`/admin`](<../src/app/admin/page.tsx>) | Admin overview, storage totals and global storage status. |
| [`/admin/activity`](<../src/app/admin/activity/page.tsx>) | Latest 100 admin activity entries. |
| [`/admin/feedback`](<../src/app/admin/feedback/page.tsx>) | Feedback list. |
| [`/admin/files`](<../src/app/admin/files/page.tsx>) | Admin file list (up to 200), storage totals and global storage status. File bytes stay in R2. |
| [`/admin/learners`](<../src/app/admin/learners/page.tsx>) | Filtered, sorted and paginated adminUsers lookup. |
| [`/admin/notifications`](<../src/app/admin/notifications/page.tsx>) | Latest 100 admin notification entries. |
| [`/admin/recovery`](<../src/app/admin/recovery/page.tsx>) | Admin recovery request list. |
| [`/admin/reports`](<../src/app/admin/reports/page.tsx>) | Recent file reports, report overview and quarantined files. |
| [`/admin/users/[id]`](<../src/app/admin/users/[id]/page.tsx>) | Existing learner: profile reads progress, storage, recent quiz/exercise attempts, activity, sessions, board override, achievements, review, files, notes, providers, daily goal and a 119-day heatmap. The page also calls activityHeatmap separately. |
| [`/certificate`](<../src/app/certificate/page.tsx>) | Signed in: progress snapshot and one certificateForUser lookup per released course. |
| [`/certificate/[courseId]`](<../src/app/certificate/[courseId]/page.tsx>) | Signed in: progress snapshot. When completion and verified final qualify, issueCertificate reads or creates the issuance during render. |
| [`/certificate/verify`](<../src/app/certificate/verify/page.tsx>) | Reads query input and can redirect to the identifier route. No additional D1. |
| [`/certificate/verify/[id]`](<../src/app/certificate/verify/[id]/page.tsx>) | Public verifyCertificate lookup for a valid-format ID, including for guests. Malformed IDs skip SQL. |
| [`/cheatsheet/[id]`](<../src/app/cheatsheet/[id]/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/cheatsheets`](<../src/app/cheatsheets/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/course/[courseId]`](<../src/app/course/[courseId]/page.tsx>) | Signed in: progress snapshot and certificateForUser. |
| [`/courses`](<../src/app/courses/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/dashboard`](<../src/app/dashboard/page.tsx>) | Signed in: progress snapshot, season rank, daily goal, review statistics, linked providers and security questions. Two streamed server components additionally query activityHeatmap and recentQuizAttempts (10). |
| [`/docs`](<../src/app/docs/page.tsx>) | Reads CSP nonce from headers. No additional D1. |
| [`/exam/final/[courseId]`](<../src/app/exam/final/[courseId]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/exam/module/[id]`](<../src/app/exam/module/[id]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/exam/placement/[courseId]`](<../src/app/exam/placement/[courseId]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/files`](<../src/app/files/page.tsx>) | Signed in: outgoing shares, owned files, files shared with the user, storage used and global storage status. Resolves backend binding. No bucket listing or object GET. |
| [`/flashcards`](<../src/app/flashcards/page.tsx>) | Session state plus bundled module question decks. Revealing an answer is a later action. |
| [`/forgot`](<../src/app/forgot/page.tsx>) | Session check for redirect. |
| [`/lab`](<../src/app/lab/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/lab/[lessonId]`](<../src/app/lab/[lessonId]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/lab/module/[moduleId]`](<../src/app/lab/module/[moduleId]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/leaderboard`](<../src/app/leaderboard/page.tsx>) | Even for guests: closedSeasons(12), then exactly one board branch (all-time snapshot, live season snapshot, or archived season standings). Signed-in personal rank/XP lookups depend on branch and whether the learner is already in the displayed rows. Board and eligibility reads use primary. |
| [`/lesson/[id]`](<../src/app/lesson/[id]/page.tsx>) | Bundled lesson. Signed in: progress snapshot and lesson note, except content-only lessons in QUIZ_COMPLETED_LESSONS. Ordinary view recording is a separate post-mount action. |
| [`/module/[id]`](<../src/app/module/[id]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/notes`](<../src/app/notes/page.tsx>) | Signed in: listNotes. |
| [`/notifications`](<../src/app/notifications/page.tsx>) | Guest: public notifications (50). Signed in: feed (100) and independent unread count, with another attempt on failure. Header independently requests its smaller feed. |
| [`/playground`](<../src/app/playground/page.tsx>) | Blank editor: session only. Signed in with a valid fileId: loadPlaygroundFile checks rate budget, file metadata, quarantine and access in D1, accounts the read, then GETs Python bytes from R2 before returning HTML. |
| [`/privacy`](<../src/app/privacy/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/quiz/[lessonId]`](<../src/app/quiz/[lessonId]/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/quizzes`](<../src/app/quizzes/page.tsx>) | Signed in: progress snapshot. Curriculum, exercises and question material used by this view come from bundled content. |
| [`/reference`](<../src/app/reference/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/reference/[category]`](<../src/app/reference/[category]/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/reference/[category]/[id]`](<../src/app/reference/[category]/[id]/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/review`](<../src/app/review/page.tsx>) | Signed in: review statistics and up to 20 due review items matched to current bundled question revisions. |
| [`/search`](<../src/app/search/page.tsx>) | searchContent on submitted query against bundled content. |
| [`/signin`](<../src/app/signin/page.tsx>) | Session check, local provider configuration and form setup. Submission is a separate action. |
| [`/signup`](<../src/app/signup/page.tsx>) | Session check, local provider configuration and form setup. Submission is a separate action. |
| [`/terms`](<../src/app/terms/page.tsx>) | Content or presentation only. No additional page-specific D1 or R2 call. |
| [`/xp`](<../src/app/xp/page.tsx>) | Signed in: lifetime XP, streak and rank, season XP and rank, archived course badges, XP history and source breakdown. |

## HTTP routes

| Method and route | Trigger and downstream calls |
| --- | --- |
| GET [/api/auth/google](../src/app/api/auth/google/route.ts) | OAuth start. D1 rate limit. Link mode additionally checks the current session and recent authentication. Sets flow cookies and redirects the browser to Google. |
| GET [/api/auth/google/callback](../src/app/api/auth/google/callback/route.ts) | D1 rate limit, flow-cookie validation, Google token exchange and signing-key lookup. Link mode binds the provider to the current account and logs activity. Sign-in resolves/creates the user, creates a session and logs activity. |
| GET [/api/certificate/verify/[id]](<../src/app/api/certificate/verify/[id]/route.ts>) | Valid-format ID reads certificate_issuance on primary. Malformed ID returns before SQL. Same helper as public verification HTML, without HTML layout costs. |
| GET [/api/curriculum/latest](../src/app/api/curriculum/latest/route.ts) | Public manifest built from bundled curriculum. Returns a version and URL. No D1 or R2. |
| GET [/api/curriculum/[version]](<../src/app/api/curriculum/[version]/route.ts>) | Public versioned curriculum projection. No D1 or R2. |
| POST [/api/files/upload](../src/app/api/files/upload/route.ts) | Drive uploader sends the body. Auth and rate limit in D1, policy and reservation before streaming, R2 PUT, then D1 finalization or cleanup. |
| GET [/api/files/[id]](<../src/app/api/files/[id]/route.ts>) | Auth, rate limit, file and access checks precede ETag/range handling. A 304 or rejected range skips R2. An admitted full or partial download increments the D1 read budget and issues one full or ranged R2 GET. |
| GET [/api/health](../src/app/api/health/route.ts) | Public liveness does no dependency I/O. Authorized `?ready=1` checks configuration, probes 13 schema targets, reads operational metrics, global retained bytes, cleanup backlog and overdue season closes, and resolves the bucket binding. No R2 object operation. |
| POST [/api/telemetry](../src/app/api/telemetry/route.ts) | Browser error reporter. Applies D1 rate budget and records an accepted allowlisted event in operational metrics. |
| POST [/api/internal/maintenance](../src/app/api/internal/maintenance/route.ts) | Bearer-authenticated maintenance. Daily and hourly branches below. |

The API wrapper can establish a request-scoped D1 session and attach a bookmark. Public curriculum and liveness bypass that setup. Middleware handles canonical redirects and response/security headers. Worker scanner-path, auth alias and favicon fast paths can return before Next. Robots uses the edge Cache API (match, then render and put on a miss). Sitemap is generated from bundled curriculum. [API wrapper](../src/lib/api-context.ts) · [Middleware](../src/middleware.ts) · [Worker entry](../custom-worker.mjs) · [Sitemap](../src/app/sitemap.ts)

## R2 object operations

| Operation | Production call path and timing |
| --- | --- |
| PUT | Streaming upload route and uploadFile action via admitAndSaveFile, or Playground manual save/autosave/overwrite via savePlaygroundFile. writeFileWithReservation adds a D1 reservation, puts an immutable key, conditionally finalizes and reads back file identity/version. On failure it marks the reservation for cleanup. Old overwrite bytes can persist pending reconciliation. |
| GET | The download handler and loadPlaygroundFile are the two application object readers. The latter runs on saved-file page render and from the editor's Open flow. The Drive listing and Open dialog's list query only fetch metadata. |
| DELETE | removeFile and adminDeleteFileCompletely call deleteFileWithReconciliation. The sweeper also calls deleteObject after claiming a queued key. The separate adminDeleteFile action deletes a D1 file row and leaves object removal to reconciliation. Account erasure queues objects for cleanup. |
| LIST | Hourly cleanupOrphanedObjects admits a Class A operation in D1, reads the cursor and lists up to 100 objects. It checks candidate keys against D1 inventory/files, queues untracked objects and advances the cursor. A separate bounded queue pass claims keys and deletes them. |
| HEAD | objectExists implements HEAD. No production page, action, route or job caller was found. putObject is likewise a tooling helper. |
| Binding lookup | globalStorageStatus can resolve the backend label; readiness checks binding presence. Neither operation reads a bucket object. |

[Native object calls and standalone filesystem fallback](../src/lib/storage.ts) · [Admission, accounting and reconciliation](../src/lib/storage-accounting.ts) · [File actions](../src/app/actions/files.ts) · [Playground actions](../src/app/actions/playground.ts) · [Cleanup](../src/jobs/orphan-cleanup.ts)

## Browser requests outside the initial render

- A link reached by pointer or keyboard can prefetch a Next server payload. Navigation, router refresh and action-triggered revalidation can render affected routes again. Dirty learning views and Drive have navigation-aware refresh paths. Editor autosave returns its new file version directly. [Link](../src/components/link.tsx) · [Learning refresh](../src/components/learning-refresh.tsx) · [Drive refresh](../src/lib/drive-refresh.ts)
- A mounted signed-in lesson can send touchLesson for the view. Completion sends a separate mutation. Starting an assessment issues a D1-backed attempt; submitting finalizes it, records verified results and eligible ledger awards, and can update reviews, achievements or lesson completion. Practice saves, hint/solution reveals, flashcard answers, notes and reviews each have their own actions. [Lesson client](../src/components/lesson-client.tsx) · [Quiz runner](../src/components/quiz-runner.tsx) · [Assessment](../src/lib/assessment.ts)
- The notification panel can refetch its feed on stale state or a cross-tab sync message. Reading, dismissing and clearing notifications are separate writes. Error reporting posts to telemetry. [Notification panel](../src/components/notification-panel.tsx) · [Error reporter](../src/lib/client-error.ts)
- Runnable editors load same-origin CodeMirror scripts/styles and warm a separate runner iframe. Its Worker loads pinned JS, WASM and stdlib through the runner ASSETS binding. Run/input/stop messages pass between browser contexts. A signed-in Playground Run can separately record activity in D1. [Editor loader](../src/lib/editor.ts) · [Runner bridge](../src/lib/python-worker-bridge.ts) · [Runner asset handler](../runner/src/worker.ts) · [Runtime](../runner/public/runtime.mjs)
- Configured auth forms load Cloudflare Turnstile in the browser and verification calls Siteverify server-side. Google OAuth uses browser navigation, server token exchange and remote JWKS with library caching. Phone verification/recovery can POST to the configured SMS provider. The optional Web Analytics beacon and Next static assets are separate browser traffic. The cache purge helper calls Cloudflare's API on operator invocation. [Auth form](../src/components/auth-form.tsx) · [Turnstile](../src/lib/turnstile.ts) · [Google](../src/lib/google.ts) · [SMS](../src/lib/sms.ts) · [Layout](../src/app/layout.tsx) · [Cache purge](../src/lib/cache-invalidation.ts)

## Scheduled and out-of-band calls

- The main Worker's configured hourly cron directly invokes the maintenance handler. It reconciles storage, prunes expired feedback, rate limits and telemetry, removes abandoned assessments and expired sessions, rebuilds leaderboard data, updates daily statistics, catches up closed days, prunes leases and closes eligible seasons. Summary and archive jobs claim D1 leases. The midnight daily branch runs daily aggregation separately. Schedules depend on the Wrangler environment. [Schedules](../wrangler.jsonc) · [Maintenance dispatcher](../src/app/api/internal/maintenance/route.ts) · [Summary jobs](../src/jobs/update-summaries.ts) · [Season close](../src/jobs/season-close.ts)
- The configured tail consumer batches one req_log insert per delivered invocation into a **separate LOGDB D1 database**. An hourly cron at minute 15 deletes up to 800 rows older than three days. Even requests with zero application D1 queries can therefore cause a later logging write. [Tail worker](../tail-logger/src/index.js) · [Tail schedule](../tail-logger/wrangler.jsonc)
- The GitHub monitor schedules an authenticated readiness probe at minute 41 every two hours if configured. Each successful authenticated probe runs the readiness query path above. [Monitor workflow](../.github/workflows/monitor.yml) · [Probe](../script/monitor.mjs)

## Server Action index

Each row links to an exported action or server helper and names its calls into application services, request state or invalidation. Conditional, fallback and failure branches are included. Rate-limit checks use D1 conditional writes and can read a blocked bucket. Revalidation can cause additional render work. [Rate-limit implementation](../src/lib/rate-limit.ts)



### src/actions/quiz-submit.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [beginQuiz](<../src/actions/quiz-submit.ts#L14>) | `currentUser`, `enforceRateLimit`, `resolveFinalTarget`, `createQuizAttempt` | [quiz-runner.tsx](<../src/components/quiz-runner.tsx>) |
| [submitQuiz](<../src/actions/quiz-submit.ts#L24>) | `currentUser`, `enforceRateLimit`, `finalizeQuizAttempt`, `passesLessonQuiz`, `recordLessonProgress`, `invalidateLeaderboardCache`, `syncAchievements`, `revalidatePath` | [quiz-runner.tsx](<../src/components/quiz-runner.tsx>), [learn.ts](<../src/app/actions/learn.ts>) |

### src/app/actions/admin.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [updateRole](<../src/app/actions/admin.ts#L45>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `setUserRole`, `logActivity`, `revalidatePath` | No named source import found |
| [updateActive](<../src/app/actions/admin.ts#L64>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `setUserActive`, `deleteSessionsForUser`, `logActivity`, `revalidatePath` | [admin-user-actions.tsx](<../src/components/admin-user-actions.tsx>) |
| [removeUser](<../src/app/actions/admin.ts#L89>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `listFiles`, `deleteUser`, `logActivity`, `revalidatePath` | [admin-user-actions.tsx](<../src/components/admin-user-actions.tsx>) |
| [adminDeleteFile](<../src/app/actions/admin.ts#L127>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getFile`, `fileIsSharedWithAdmin`, `deleteFileRow`, `logActivity`, `revalidatePath` | [admin-file-actions.tsx](<../src/components/admin-file-actions.tsx>) |
| [adminDeleteFileCompletely](<../src/app/actions/admin.ts#L148>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getFile`, `deleteFileWithReconciliation`, `logActivity`, `revalidatePath` | [admin-quarantined-files.tsx](<../src/components/admin-quarantined-files.tsx>) |
| [adminLiftQuarantine](<../src/app/actions/admin.ts#L173>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getFile`, `liftFileQuarantine`, `logActivity`, `revalidatePath` | [admin-quarantined-files.tsx](<../src/components/admin-quarantined-files.tsx>) |
| [revokeSessions](<../src/app/actions/admin.ts#L196>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `deleteSessionsForUser`, `logActivity`, `revalidatePath` | [admin-user-actions.tsx](<../src/components/admin-user-actions.tsx>) |
| [approveRecovery](<../src/app/actions/admin.ts#L223>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `normalizeAdminRecoveryReference`, `approveAdminRecoveryRequest`, `logActivity`, `revalidatePath` | [admin-recovery-actions.tsx](<../src/components/admin-recovery-actions.tsx>) |
| [rejectRecovery](<../src/app/actions/admin.ts#L260>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `rejectAdminRecoveryRequest`, `logActivity`, `revalidatePath` | [admin-recovery-actions.tsx](<../src/components/admin-recovery-actions.tsx>) |
| [checkUsernameAvailability](<../src/app/actions/admin.ts#L290>) | `requireAdmin`, `normalizeUsername`, `getUserById`, `getUserByUsername`, `getUserByIdentity`, `placeholderEmail` | [admin-edit-username-modal.tsx](<../src/components/admin-edit-username-modal.tsx>) |
| [updateUserUsername](<../src/app/actions/admin.ts#L354>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `normalizeUsername`, `getUserByUsername`, `getUserByIdentity`, `placeholderEmail`, `setUserUsername`, `logActivity`, `revalidatePath` | [admin-edit-username-modal.tsx](<../src/components/admin-edit-username-modal.tsx>) |
| [toggleLeaderboardVisibility](<../src/app/actions/admin.ts#L415>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `setLeaderboardOverride`, `logActivity`, `revalidatePath` | [admin-leaderboard-toggle.tsx](<../src/components/admin-leaderboard-toggle.tsx>) |
| [adminUpdateUserName](<../src/app/actions/admin.ts#L452>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `normalizeDisplayName`, `setUserName`, `logActivity`, `revalidatePath` | [admin-edit-name-modal.tsx](<../src/components/admin-edit-name-modal.tsx>) |
| [adminToggleForceNameChange](<../src/app/actions/admin.ts#L500>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `setForceNameChange`, `logActivity`, `revalidatePath` | [admin-edit-name-modal.tsx](<../src/components/admin-edit-name-modal.tsx>) |

### src/app/actions/auth.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [deleteAccount](<../src/app/actions/auth.ts#L111>) | `requireUser`, `requireRecentAuthentication`, `enforceRateLimit`, `cookies`, `eraseOwnAccount`, `logEvent`, `revalidatePath`, `redirect` | [delete-account-form.tsx](<../src/components/delete-account-form.tsx>) |
| [signUp](<../src/app/actions/auth.ts#L145>) | `enforceRateLimit`, `headers`, `verifyTurnstile`, `getUserByUsername`, `createUser`, `hashPassword`, `logActivity`, `startSession`, `safeInternalDestination`, `logEvent`, `errorCode` | [page.tsx](<../src/app/signup/page.tsx>) |
| [signIn](<../src/app/actions/auth.ts#L200>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `headers`, `verifyTurnstile`, `verifyPassword`, `passwordHashNeedsUpgrade`, `hashPassword`, `changePasswordConditionally`, `logActivity`, `startSession`, `cookies`, `safeInternalDestination` | [page.tsx](<../src/app/signin/page.tsx>) |
| [signOut](<../src/app/actions/auth.ts#L275>) | Delegates to signOut in sign-out.ts (session deletion and cookie clearing). | No named source import found |
| [changePassword](<../src/app/actions/auth.ts#L279>) | `requireUser`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `verifyPassword`, `changePasswordConditionally`, `hashPassword`, `deleteSessionsForUser`, `startSession`, `cookies`, `logActivity` | [change-password-form.tsx](<../src/components/change-password-form.tsx>), [force-password-change-form.tsx](<../src/components/force-password-change-form.tsx>) |
| [startPhoneVerification](<../src/app/actions/auth.ts#L318>) | `requireUser`, `requireRecentAuthentication`, `enforceRateLimit`, `normalizePhone`, `enforceAccountRateLimit`, `verifiedPhoneBelongsToAnother`, `generateOtp`, `createPhoneVerificationCode`, `hashCode`, `sendSms`, `invalidateSmsProof`, `maskPhone` | [phone-form.tsx](<../src/components/phone-form.tsx>) |
| [confirmPhoneVerification](<../src/app/actions/auth.ts#L368>) | `requireUser`, `enforceRateLimit`, `findPhoneVerificationCode`, `hashCode`, `countPhoneVerificationAttempt`, `verifiedPhoneBelongsToAnother`, `burnPhoneVerificationCode`, `verifyPhoneWithOtp`, `logActivity`, `revalidatePath`, `maskPhone` | [phone-form.tsx](<../src/components/phone-form.tsx>) |
| [removeMyPhone](<../src/app/actions/auth.ts#L423>) | `requireUser`, `requireRecentAuthentication`, `setUserPhone`, `deletePhoneVerificationCodes`, `logActivity`, `revalidatePath` | [phone-form.tsx](<../src/components/phone-form.tsx>) |
| [updateMyProfile](<../src/app/actions/auth.ts#L440>) | `requireUser`, `enforceRateLimit`, `normalizeDisplayName`, `setUserProfile`, `setForceNameChange`, `logActivity`, `revalidatePath` | [profile-form.tsx](<../src/components/profile-form.tsx>) |
| [updateMySecurityQuestions](<../src/app/actions/auth.ts#L470>) | `requireUser`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `isAdminEmail`, `verifyPassword`, `replaceSecurityQuestions`, `logActivity`, `revalidatePath`, `isSecurityQuestionKey`, `validSecurityAnswer`, `hashPassword`, `normalizeSecurityAnswer`, `clearSecurityRecoveryFailures` | [security-questions-form.tsx](<../src/components/security-questions-form.tsx>) |
| [startRecovery](<../src/app/actions/auth.ts#L560>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `listSecurityQuestions`, `securityQuestionPrompt`, `activeAdminRecoveryState`, `currentAdminRecoveryGrant`, `adminRecoveryPendingGrantMatches`, `adminRecoveryReference`, `adminRecoveryGrantMatches`, `linkedProviders`, `maskPhone`, `isAdminEmail` | [forgot-form.tsx](<../src/components/forgot-form.tsx>) |
| [sendRecoveryPhoneCode](<../src/app/actions/auth.ts#L633>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `enforceAccountRateLimit`, `generateOtp`, `createRecoveryCode`, `hashCode`, `sendSms`, `invalidateSmsProof`, `maskPhone` | [forgot-form.tsx](<../src/components/forgot-form.tsx>) |
| [requestAdminRecoveryHelp](<../src/app/actions/auth.ts#L665>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `newAdminRecoveryGrant`, `createAdminRecoveryRequest`, `currentAdminRecoveryGrant`, `adminRecoveryGrantMatches`, `rememberAdminRecoveryGrant`, `logActivity`, `revalidatePath`, `adminRecoveryReference` | [forgot-form.tsx](<../src/components/forgot-form.tsx>) |
| [confirmRecovery](<../src/app/actions/auth.ts#L723>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `findRecoveryCode`, `hashCode`, `countRecoveryAttempt`, `resetPasswordWithOtp`, `hashPassword`, `logActivity`, `redirect` | [forgot-form.tsx](<../src/components/forgot-form.tsx>) |
| [confirmSecurityRecovery](<../src/app/actions/auth.ts#L778>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `isAdminEmail`, `securityRecoveryLockedUntil`, `listSecurityQuestions`, `verifyPassword`, `normalizeSecurityAnswer`, `countSecurityRecoveryFailure`, `resetPasswordWithQuestions`, `hashPassword`, `clearSecurityRecoveryFailures`, `logActivity`, `redirect` | [forgot-form.tsx](<../src/components/forgot-form.tsx>) |
| [confirmAdminRecovery](<../src/app/actions/auth.ts#L850>) | `getUserByIdentity`, `enforceRateLimit`, `accountRateKey`, `currentAdminRecoveryGrant`, `resetPasswordWithAdminGrant`, `hashPassword`, `logActivity`, `clearAdminRecoveryGrant`, `revalidatePath`, `redirect` | [forgot-form.tsx](<../src/components/forgot-form.tsx>) |
| [signOutAllDevices](<../src/app/actions/auth.ts#L885>) | `requireUser`, `requireRecentAuthentication`, `deleteSessionsForUser`, `endSession`, `revalidatePath`, `redirect` | [active-sessions-card.tsx](<../src/components/active-sessions-card.tsx>) |
| [signOutOtherDevices](<../src/app/actions/auth.ts#L898>) | `requireUser`, `currentSessionToken`, `deleteOtherSessionsForUser`, `logActivity`, `revalidatePath` | [active-sessions-card.tsx](<../src/components/active-sessions-card.tsx>) |

### src/app/actions/feedback.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [submitFeedback](<../src/app/actions/feedback.ts#L15>) | `currentUser`, `enforceRateLimit`, `normalizeFeedbackMessage`, `sanitizeFeedbackScreenshot`, `headers`, `feedbackTelemetry`, `getDb` | [feedback-panel.tsx](<../src/components/feedback-panel.tsx>) |
| [removeFeedback](<../src/app/actions/feedback.ts#L38>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `deleteFeedbackItem`, `revalidatePath` | [admin-feedback-delete.tsx](<../src/components/admin-feedback-delete.tsx>) |

### src/app/actions/files.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [uploadFile](<../src/app/actions/files.ts#L29>) | `requireUser`, `enforceRateLimit`, `admitAndSaveFile`, `revalidatePath` | No named source import found |
| [removeFile](<../src/app/actions/files.ts#L59>) | `requireUser`, `enforceRateLimit`, `getFile`, `deleteFileWithReconciliation`, `storageErrorMessage`, `revalidatePath` | [file-list.tsx](<../src/components/file-list.tsx>) |
| [renameOwnFile](<../src/app/actions/files.ts#L76>) | `requireUser`, `enforceRateLimit`, `getFile`, `sanitizeName`, `describeExtension`, `renameFile`, `revalidatePath` | [file-list.tsx](<../src/components/file-list.tsx>) |
| [shareOwnFileWithAdmin](<../src/app/actions/files.ts#L102>) | `requireUser`, `enforceRateLimit`, `getFile`, `shareFileWithAdmin`, `revalidatePath` | [file-list.tsx](<../src/components/file-list.tsx>) |
| [shareOwnFileWithUser](<../src/app/actions/files.ts#L121>) | `requireUser`, `enforceRateLimit`, `getFile`, `normalizeUsername`, `getUserByUsername`, `shareFileWithUser`, `revalidatePath` | [file-list.tsx](<../src/components/file-list.tsx>) |
| [revokeOwnFileShare](<../src/app/actions/files.ts#L161>) | `requireUser`, `enforceRateLimit`, `getFile`, `revokeFileShare`, `revalidatePath` | [file-list.tsx](<../src/components/file-list.tsx>) |
| [reportFile](<../src/app/actions/files.ts#L186>) | `requireUser`, `enforceRateLimit`, `getFile`, `revalidatePath` | [file-report-control.tsx](<../src/components/file-report-control.tsx>) |
| [setFileQuarantine](<../src/app/actions/files.ts#L202>) | `enforceRateLimit`, `revalidatePath` | [file-report-control.tsx](<../src/components/file-report-control.tsx>) |

### src/app/actions/font-size.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [saveFontPreferencesAction](<../src/app/actions/font-size.ts#L12>) | `cookies`, `clampFontScale`, `currentUser`, `enforceRateLimit`, `setUserFontPreferences`, `sanitizeLocalScales` | [font-size-provider.tsx](<../src/components/font-size-provider.tsx>) |
| [getServerFontScale](<../src/app/actions/font-size.ts#L43>) | `cookies`, `clampFontScale` | [layout.tsx](<../src/app/layout.tsx>) |
| [getAccountFontPreferences](<../src/app/actions/font-size.ts#L68>) | `currentUser`, `getUserFontPreferences` | [layout.tsx](<../src/app/layout.tsx>) |

### src/app/actions/learn.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [touchLesson](<../src/app/actions/learn.ts#L41>) | `currentUser`, `enforceRateLimit`, `recordLessonProgress`, `progressSnapshot` | [lesson-client.tsx](<../src/components/lesson-client.tsx>) |
| [submitExercise](<../src/app/actions/learn.ts#L66>) | `currentUser`, `enforceRateLimit`, `recordPractice`, `findExercise`, `practicePassed`, `isLabTask`, `recordExerciseAttempt`, `progressSnapshot` | [module-labs.tsx](<../src/components/module-labs.tsx>), [lesson-lab.tsx](<../src/components/lab/lesson-lab.tsx>) |
| [revealExerciseHint](<../src/app/actions/learn.ts#L129>) | `currentUser`, `enforceRateLimit`, `findExercise`, `recordExerciseHintReveal` | [code.tsx](<../src/components/code.tsx>), [trace-task.tsx](<../src/components/lab/trace-task.tsx>) |
| [revealExerciseSolution](<../src/app/actions/learn.ts#L147>) | `currentUser`, `enforceRateLimit`, `findExercise`, `recordExerciseSolutionReveal`, `revealedAnswer` | [code.tsx](<../src/components/code.tsx>), [trace-task.tsx](<../src/components/lab/trace-task.tsx>) |
| [checkLabTrace](<../src/app/actions/learn.ts#L171>) | `currentUser`, `enforceRateLimit`, `parseLabTaskId`, `findExercise`, `isLabTask`, `traceMistakes`, `recordExerciseAttempt` | [trace-task.tsx](<../src/components/lab/trace-task.tsx>) |
| [revealFlashcardAnswer](<../src/app/actions/learn.ts#L197>) | `currentUser`, `enforceRateLimit`, `answerText` | [flashcard-deck.tsx](<../src/components/flashcard-deck.tsx>) |
| [submitQuiz](<../src/app/actions/learn.ts#L212>) | `submitIssuedQuiz` | No named source import found |
| [submitReview](<../src/app/actions/learn.ts#L219>) | `currentUser`, `enforceRateLimit`, `finalizeReview`, `syncAchievements`, `revalidatePath` | [review-session.tsx](<../src/components/review-session.tsx>) |
| [updateNote](<../src/app/actions/learn.ts#L235>) | `currentUser`, `enforceRateLimit`, `saveNote`, `syncAchievements`, `revalidatePath` | [note-editor.tsx](<../src/components/note-editor.tsx>) |
| [updateDailyGoal](<../src/app/actions/learn.ts#L251>) | `currentUser`, `enforceRateLimit`, `setDailyGoal`, `revalidatePath` | [daily-goal-form.tsx](<../src/components/daily-goal-form.tsx>) |
| [logPlaygroundRun](<../src/app/actions/learn.ts#L267>) | `currentUser`, `enforceRateLimit`, `logActivity`, `syncAchievements` | [playground-client.tsx](<../src/components/playground-client.tsx>) |

### src/app/actions/lesson-reveal.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [revealLessonSecret](<../src/app/actions/lesson-reveal.ts#L28>) | `currentUser`, `enforceRateLimit` | [use-lesson-secrets.ts](<../src/components/lesson/use-lesson-secrets.ts>) |

### src/app/actions/notifications.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [markNotificationReadAction](<../src/app/actions/notifications.ts#L33>) | `currentUser`, `enforceRateLimit`, `markNotificationAsRead`, `dismissNotification`, `markAllNotificationsAsRead`, `dismissAllNotifications`, `revalidatePath` | [notification-panel.tsx](<../src/components/notification-panel.tsx>), [notifications-page-client.tsx](<../src/components/notifications-page-client.tsx>) |
| [markAllNotificationsReadAction](<../src/app/actions/notifications.ts#L34>) | `currentUser`, `enforceRateLimit`, `markNotificationAsRead`, `dismissNotification`, `markAllNotificationsAsRead`, `dismissAllNotifications`, `revalidatePath` | [notification-panel.tsx](<../src/components/notification-panel.tsx>), [notifications-page-client.tsx](<../src/components/notifications-page-client.tsx>) |
| [clearNotificationAction](<../src/app/actions/notifications.ts#L35>) | `currentUser`, `enforceRateLimit`, `markNotificationAsRead`, `dismissNotification`, `markAllNotificationsAsRead`, `dismissAllNotifications`, `revalidatePath` | [notification-panel.tsx](<../src/components/notification-panel.tsx>), [notifications-page-client.tsx](<../src/components/notifications-page-client.tsx>) |
| [clearAllNotificationsAction](<../src/app/actions/notifications.ts#L36>) | `currentUser`, `enforceRateLimit`, `markNotificationAsRead`, `dismissNotification`, `markAllNotificationsAsRead`, `dismissAllNotifications`, `revalidatePath` | [notification-panel.tsx](<../src/components/notification-panel.tsx>), [notifications-page-client.tsx](<../src/components/notifications-page-client.tsx>) |
| [adminSendNotificationAction](<../src/app/actions/notifications.ts#L38>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `safeNotificationLink`, `getUserByUsername`, `getUserById`, `createNotification`, `revalidatePath` | [admin-notification-form.tsx](<../src/components/admin-notification-form.tsx>) |
| [adminSendFeedbackSolutionAction](<../src/app/actions/notifications.ts#L66>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `getUserById`, `safeNotificationLink`, `createNotification`, `revalidatePath` | [admin-feedback-solution-modal.tsx](<../src/components/admin-feedback-solution-modal.tsx>) |
| [adminDeleteNotificationAction](<../src/app/actions/notifications.ts#L91>) | `requireAdmin`, `requireRecentAuthentication`, `enforceRateLimit`, `adminDeleteNotification`, `revalidatePath` | [admin-notification-delete.tsx](<../src/components/admin-notification-delete.tsx>) |
| [getLatestNotificationsAction](<../src/app/actions/notifications.ts#L108>) | `currentUser`, `getUserNotificationFeed` | [notification-panel.tsx](<../src/components/notification-panel.tsx>) |

### src/app/actions/playground.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [savePlaygroundFile](<../src/app/actions/playground.ts#L16>) | `currentUser`, `enforceRateLimit`, `sanitizeName`, `findUserFileByName`, `getFile`, `writeFileWithReservation`, `storageErrorMessage` | [playground-client.tsx](<../src/components/playground-client.tsx>) |
| [loadPlaygroundFile](<../src/app/actions/playground.ts#L51>) | `currentUser`, `enforceRateLimit`, `getFile`, `canDownloadFile`, `recordStorageRead`, `readObject`, `readTextBounded` | [playground-client.tsx](<../src/components/playground-client.tsx>), [page.tsx](<../src/app/playground/page.tsx>) |
| [listPlaygroundFiles](<../src/app/actions/playground.ts#L71>) | `currentUser`, `enforceRateLimit`, `listUserCodeFiles` | [playground-client.tsx](<../src/components/playground-client.tsx>) |

### src/app/actions/sign-out.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [signOut](<../src/app/actions/sign-out.ts#L13>) | `cookies`, `endSession`, `revalidatePath`, `redirect` | [menu-panels.tsx](<../src/components/shell/menu-panels.tsx>), [site-header.tsx](<../src/components/shell/site-header.tsx>), [page.tsx](<../src/app/account/page.tsx>), [auth.ts](<../src/app/actions/auth.ts>) |

### src/app/actions/theme.ts

| Server export | Application and request helpers used on its branches | Direct source importers |
| --- | --- | --- |
| [toggleTheme](<../src/app/actions/theme.ts#L7>) | `cookies` | No named source import found |
| [setThemeCookieAction](<../src/app/actions/theme.ts#L19>) | `cookies` | [theme-toggle.tsx](<../src/components/theme-toggle.tsx>) |

## Writes performed inside D1

SQL triggers can multiply the work behind a single application statement. Storage reservation and deletion triggers maintain capacity, inventory, operation counters and cleanup records. Assessment finalization and practice writes update learning summaries. Award paths insert idempotently into xp_ledger, whose triggers maintain lifetime and seasonal totals. Erasure can cascade into many user-owned tables. These effects count when estimating database cost even though they have no second HTTP call. [Storage migration](../migrations/0010_storage_accounting.sql) · [Read-budget migration](../migrations/0016_read_budget.sql) · [Ledger](../migrations/0030_xp_ledger.sql) · [Award paths](../migrations/0031_xp_award_paths.sql) · [Season summaries](../migrations/0032_season_summaries.sql)

## Source index of database calls

Each group links to the first listed call. The numbers are source lines containing direct database helper calls, grouped by the preceding top-level function or constant. Use the implementation to distinguish reads, writes, conditional queries and batches. SQL triggers can touch additional tables. Presence here alone does not establish a live caller.

**src/app/actions/feedback.ts**

[submitFeedback](<../src/app/actions/feedback.ts#L30>) (30)

**src/app/api/health/route.ts**

[handleGET](<../src/app/api/health/route.ts#L28>) (28, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 46, 47)

**src/app/api/internal/maintenance/route.ts**

[POST](<../src/app/api/internal/maintenance/route.ts#L34>) (34, 35)

**src/db/database-session.ts**

[validBookmark](<../src/db/database-session.ts#L79>) (79)

**src/db/queries/activity.ts**

[logActivity](<../src/db/queries/activity.ts#L12>) (12)

**src/db/queries/admin.ts**

[setLeaderboardOverride](<../src/db/queries/admin.ts#L22>) (22) · [getLeaderboardOverride](<../src/db/queries/admin.ts#L38>) (38) · [adminOverview](<../src/db/queries/admin.ts#L49>) (49, 60, 62, 65, 68, 71) · [adminUsers](<../src/db/queries/admin.ts#L125>) (125, 157) · [adminUserDetail](<../src/db/queries/admin.ts#L224>) (224, 230, 237) · [adminActivity](<../src/db/queries/admin.ts#L256>) (256) · [adminFiles](<../src/db/queries/admin.ts#L276>) (276) · [adminFilesForOwner](<../src/db/queries/admin.ts#L298>) (298) · [adminLearnerProfile](<../src/db/queries/admin.ts#L347>) (347, 354, 361, 368) · [adminFeedbackList](<../src/db/queries/admin.ts#L413>) (413) · [adminFeedbackCount](<../src/db/queries/admin.ts#L430>) (430) · [deleteFeedbackItem](<../src/db/queries/admin.ts#L435>) (435)

**src/db/queries/analytics.ts**

[progressSnapshotCached](<../src/db/queries/analytics.ts#L30>) (30, 36, 48) · [recentQuizAttempts](<../src/db/queries/analytics.ts#L141>) (141) · [latestLessonCompletionAt](<../src/db/queries/analytics.ts#L154>) (154) · [leaderboard](<../src/db/queries/analytics.ts#L186>) (186) · [leaderboardSnapshot](<../src/db/queries/analytics.ts#L211>) (211) · [rankForUser](<../src/db/queries/analytics.ts#L227>) (227) · [seasonLeaderboard](<../src/db/queries/analytics.ts#L298>) (298, 299) · [seasonRankForUser](<../src/db/queries/analytics.ts#L308>) (308, 309) · [seasonLeaderboardSnapshot](<../src/db/queries/analytics.ts#L343>) (343) · [closedSeasons](<../src/db/queries/analytics.ts#L367>) (367) · [seasonArchiveBoard](<../src/db/queries/analytics.ts#L395>) (395, 396) · [seasonArchiveRankForUser](<../src/db/queries/analytics.ts#L404>) (404, 405) · [seasonXpForUser](<../src/db/queries/analytics.ts#L419>) (419, 420) · [seasonBadgesForUser](<../src/db/queries/analytics.ts#L448>) (448)

**src/db/queries/auth.ts**

[createRecoveryCode](<../src/db/queries/auth.ts#L21>) (21) · [findRecoveryCode](<../src/db/queries/auth.ts#L29>) (29) · [burnRecoveryCode](<../src/db/queries/auth.ts#L42>) (42) · [countRecoveryAttempt](<../src/db/queries/auth.ts#L50>) (50) · [createPhoneVerificationCode](<../src/db/queries/auth.ts#L62>) (62) · [findPhoneVerificationCode](<../src/db/queries/auth.ts#L68>) (68) · [countPhoneVerificationAttempt](<../src/db/queries/auth.ts#L77>) (77) · [burnPhoneVerificationCode](<../src/db/queries/auth.ts#L81>) (81) · [deletePhoneVerificationCodes](<../src/db/queries/auth.ts#L88>) (88) · [verifiedPhoneBelongsToAnother](<../src/db/queries/auth.ts#L97>) (97) · [listSecurityQuestions](<../src/db/queries/auth.ts#L112>) (112) · [replaceSecurityQuestions](<../src/db/queries/auth.ts#L132>) (132) · [securityRecoveryLockedUntil](<../src/db/queries/auth.ts#L154>) (154) · [countSecurityRecoveryFailure](<../src/db/queries/auth.ts#L171>) (171) · [clearSecurityRecoveryFailures](<../src/db/queries/auth.ts#L182>) (182) · [latestAdminRecoveryRequest](<../src/db/queries/auth.ts#L199>) (199) · [activeAdminRecoveryState](<../src/db/queries/auth.ts#L220>) (220, 236) · [createAdminRecoveryRequest](<../src/db/queries/auth.ts#L273>) (273, 296) · [listAdminRecoveryRequests](<../src/db/queries/auth.ts#L305>) (305) · [pendingAdminRecoveryCount](<../src/db/queries/auth.ts#L330>) (330) · [approveAdminRecoveryRequest](<../src/db/queries/auth.ts#L346>) (346) · [rejectAdminRecoveryRequest](<../src/db/queries/auth.ts#L364>) (364) · [adminRecoveryGrantMatches](<../src/db/queries/auth.ts#L387>) (387) · [adminRecoveryPendingGrantMatches](<../src/db/queries/auth.ts#L401>) (401) · [consumeAdminRecoveryGrant](<../src/db/queries/auth.ts#L417>) (417) · [upsertOauthUser](<../src/db/queries/auth.ts#L448>) (448, 463, 490, 501) · [linkOauthToUser](<../src/db/queries/auth.ts#L528>) (528, 545, 557) · [linkedProviders](<../src/db/queries/auth.ts#L575>) (575)

**src/db/queries/certificates.ts**

[certificateForUser](<../src/db/queries/certificates.ts#L12>) (12) · [issueCertificate](<../src/db/queries/certificates.ts#L25>) (25, 31) · [verifyCertificate](<../src/db/queries/certificates.ts#L44>) (44)

**src/db/queries/files.ts**

[listFiles](<../src/db/queries/files.ts#L23>) (23) · [getFile](<../src/db/queries/files.ts#L33>) (33) · [storageUsed](<../src/db/queries/files.ts#L39>) (39) · [insertFile](<../src/db/queries/files.ts#L51>) (51) · [deleteFileRow](<../src/db/queries/files.ts#L58>) (58) · [renameFile](<../src/db/queries/files.ts#L63>) (63) · [findUserFileByName](<../src/db/queries/files.ts#L68>) (68) · [updateFileContent](<../src/db/queries/files.ts#L83>) (83) · [listUserCodeFiles](<../src/db/queries/files.ts#L92>) (92) · [listFileSharesForOwner](<../src/db/queries/files.ts#L118>) (118) · [shareFileWithAdmin](<../src/db/queries/files.ts#L132>) (132) · [shareFileWithUser](<../src/db/queries/files.ts#L147>) (147) · [revokeFileShare](<../src/db/queries/files.ts#L160>) (160) · [fileIsSharedWithAdmin](<../src/db/queries/files.ts#L169>) (169) · [fileIsSharedWithUser](<../src/db/queries/files.ts#L186>) (186) · [listFilesSharedWithUser](<../src/db/queries/files.ts#L219>) (219, 248) · [fileStorageSummary](<../src/db/queries/files.ts#L277>) (277) · [adminStorageTotals](<../src/db/queries/files.ts#L284>) (284, 285) · [insertFileReport](<../src/db/queries/files.ts#L298>) (298) · [moderateReportedFile](<../src/db/queries/files.ts#L310>) (310, 314) · [liftFileQuarantine](<../src/db/queries/files.ts#L319>) (319) · [recentFileReports](<../src/db/queries/files.ts#L341>) (341) · [fileReportOverview](<../src/db/queries/files.ts#L359>) (359) · [listQuarantinedFiles](<../src/db/queries/files.ts#L395>) (395) · [openFileReportsCount](<../src/db/queries/files.ts#L419>) (419) · [monthlyUploadBytes](<../src/db/queries/files.ts#L431>) (431) · [monthlyClassAOperationsCount](<../src/db/queries/files.ts#L441>) (441) · [recentUserUploadsCount](<../src/db/queries/files.ts#L453>) (453) · [globalStorageStatus](<../src/db/queries/files.ts#L500>) (500, 501)

**src/db/queries/learning.ts**

[markLessonViewed](<../src/db/queries/learning.ts#L43>) (43, 54) · [getNote](<../src/db/queries/learning.ts#L86>) (86) · [saveNote](<../src/db/queries/learning.ts#L97>) (97, 102) · [listNotes](<../src/db/queries/learning.ts#L112>) (112) · [listAchievements](<../src/db/queries/learning.ts#L154>) (154) · [syncAchievements](<../src/db/queries/learning.ts#L199>) (199)

**src/db/queries/notifications.ts**

[getUserNotificationsCached](<../src/db/queries/notifications.ts#L23>) (23) · [getPublicNotifications](<../src/db/queries/notifications.ts#L115>) (115) · [getUnreadNotificationCount](<../src/db/queries/notifications.ts#L150>) (150) · [dismissNotification](<../src/db/queries/notifications.ts#L177>) (177) · [dismissAllNotifications](<../src/db/queries/notifications.ts#L193>) (193, 203) · [markNotificationAsRead](<../src/db/queries/notifications.ts#L224>) (224) · [markAllNotificationsAsRead](<../src/db/queries/notifications.ts#L240>) (240) · [createNotification](<../src/db/queries/notifications.ts#L268>) (268) · [adminListNotifications](<../src/db/queries/notifications.ts#L299>) (299) · [adminDeleteNotification](<../src/db/queries/notifications.ts#L341>) (341) · [ensureVersionNotification](<../src/db/queries/notifications.ts#L360>) (360)

**src/db/queries/sessions.ts**

[createSession](<../src/db/queries/sessions.ts#L44>) (44) · [getSessionUser](<../src/db/queries/sessions.ts#L55>) (55, 62) · [deleteSession](<../src/db/queries/sessions.ts#L67>) (67) · [deleteSessionsForUser](<../src/db/queries/sessions.ts#L71>) (71) · [getActiveSessionsForUser](<../src/db/queries/sessions.ts#L96>) (96) · [deleteOtherSessionsForUser](<../src/db/queries/sessions.ts#L130>) (130) · [pruneExpiredSessions](<../src/db/queries/sessions.ts#L138>) (138)

**src/db/queries/user-record.ts**

[getUserById](<../src/db/queries/user-record.ts#L9>) (9)

**src/db/queries/users.ts**

[getUserByEmail](<../src/db/queries/users.ts#L36>) (36) · [getUserByUsername](<../src/db/queries/users.ts#L40>) (40) · [createUser](<../src/db/queries/users.ts#L99>) (99) · [touchUser](<../src/db/queries/users.ts#L116>) (116) · [setUserRole](<../src/db/queries/users.ts#L122>) (122) · [setUserActive](<../src/db/queries/users.ts#L126>) (126) · [setUserPassword](<../src/db/queries/users.ts#L134>) (134) · [setUserPhone](<../src/db/queries/users.ts#L138>) (138) · [setUserVerifiedPhone](<../src/db/queries/users.ts#L147>) (147) · [setUserName](<../src/db/queries/users.ts#L160>) (160) · [setUserProfile](<../src/db/queries/users.ts#L167>) (167) · [setForceNameChange](<../src/db/queries/users.ts#L172>) (172) · [setUserUsername](<../src/db/queries/users.ts#L187>) (187) · [promotePlaceholderEmail](<../src/db/queries/users.ts#L198>) (198) · [deleteUser](<../src/db/queries/users.ts#L207>) (207) · [countUsers](<../src/db/queries/users.ts#L211>) (211) · [setDailyGoal](<../src/db/queries/users.ts#L221>) (221) · [getUserFontPreferences](<../src/db/queries/users.ts#L238>) (238) · [setUserFontPreferences](<../src/db/queries/users.ts#L269>) (269)

**src/db/summary-queries.ts**

[getUserLearningTotals](<../src/db/summary-queries.ts#L17>) (17) · [getPlaygroundRunCount](<../src/db/summary-queries.ts#L26>) (26) · [getPracticeProgress](<../src/db/summary-queries.ts#L32>) (32) · [getActivityDayCounts](<../src/db/summary-queries.ts#L39>) (39) · [getDailyGoalCount](<../src/db/summary-queries.ts#L44>) (44) · [getCurrentStreak](<../src/db/summary-queries.ts#L50>) (50) · [getDailyStats](<../src/db/summary-queries.ts#L70>) (70) · [getLeaderboardSnapshot](<../src/db/summary-queries.ts#L77>) (77)

**src/jobs/orphan-cleanup.ts**

[cleanupOrphanedObjects](<../src/jobs/orphan-cleanup.ts#L10>) (10, 14, 18, 23, 24, 29, 33, 37, 42, 52, 57)

**src/jobs/privacy-retention.ts**

[purgeExpiredFeedback](<../src/jobs/privacy-retention.ts#L20>) (20, 21)

**src/jobs/season-close.ts**

[closeSeason](<../src/jobs/season-close.ts#L80>) (80, 82, 86, 102, 122) · [pendingSeasonCloses](<../src/jobs/season-close.ts#L146>) (146)

**src/jobs/update-summaries.ts**

[claimLease](<../src/jobs/update-summaries.ts#L17>) (17) · [releaseLease](<../src/jobs/update-summaries.ts#L23>) (23) · [computeDailyStats](<../src/jobs/update-summaries.ts#L38>) (38) · [rebuildLeaderboardCache](<../src/jobs/update-summaries.ts#L71>) (71) · [catchUpDailyStats](<../src/jobs/update-summaries.ts#L103>) (103) · [pruneSummaryJobLeases](<../src/jobs/update-summaries.ts#L119>) (119)

**src/lib/account-erasure.ts**

[eraseOwnAccount](<../src/lib/account-erasure.ts#L12>) (12)

**src/lib/assessment.ts**

[createQuizAttempt](<../src/lib/assessment.ts#L49>) (49, 59) · [finalizeQuizAttempt](<../src/lib/assessment.ts#L87>) (87, 89, 120) · [storedResult](<../src/lib/assessment.ts#L144>) (144) · [recordPractice](<../src/lib/assessment.ts#L171>) (171) · [assessmentReviewStats](<../src/lib/assessment.ts#L188>) (188) · [dueAssessmentReviews](<../src/lib/assessment.ts#L197>) (197) · [queueExamReviewCards](<../src/lib/assessment.ts#L236>) (236) · [finalizeReview](<../src/lib/assessment.ts#L252>) (252, 258)

**src/lib/auth-security.ts**

[changePasswordConditionally](<../src/lib/auth-security.ts#L11>) (11) · [resetPasswordWithOtp](<../src/lib/auth-security.ts#L15>) (15) · [resetPasswordWithAdminGrant](<../src/lib/auth-security.ts#L25>) (25, 33) · [verifyPhoneWithOtp](<../src/lib/auth-security.ts#L37>) (37) · [resetPasswordWithQuestions](<../src/lib/auth-security.ts#L49>) (49) · [invalidateSmsProof](<../src/lib/auth-security.ts#L57>) (57, 58)

**src/lib/operational-metrics.ts**

[recordOperationalEvent](<../src/lib/operational-metrics.ts#L7>) (7) · [getOperationalMetrics](<../src/lib/operational-metrics.ts#L14>) (14, 17) · [pruneOperationalMetrics](<../src/lib/operational-metrics.ts#L21>) (21)

**src/lib/rate-limit.ts**

[checkRateLimit](<../src/lib/rate-limit.ts#L43>) (43, 52) · [pruneRateLimits](<../src/lib/rate-limit.ts#L96>) (96)

**src/lib/session.ts**

[requireRecentAuthentication](<../src/lib/session.ts#L126>) (126)

**src/lib/storage-accounting.ts**

[writeFileWithReservation](<../src/lib/storage-accounting.ts#L49>) (49, 54, 56, 61) · [deleteFileWithReconciliation](<../src/lib/storage-accounting.ts#L154>) (154, 163) · [recordStorageRead](<../src/lib/storage-accounting.ts#L175>) (175)

**src/lib/xp/ledger.ts**

[insertReturning](<../src/lib/xp/ledger.ts#L142>) (142) · [xpPaidForKeys](<../src/lib/xp/ledger.ts#L160>) (160)

**src/lib/xp/service.ts**

[getExerciseRecord](<../src/lib/xp/service.ts#L26>) (26) · [recordExerciseHintReveal](<../src/lib/xp/service.ts#L55>) (55) · [recordExerciseSolutionReveal](<../src/lib/xp/service.ts#L70>) (70) · [recordExerciseAttempt](<../src/lib/xp/service.ts#L107>) (107, 127) · [getUserXpEvents](<../src/lib/xp/service.ts#L162>) (162) · [getUserXpBreakdown](<../src/lib/xp/service.ts#L176>) (176)
