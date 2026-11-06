# API reference, v1.9

Audit reference: original production audit §4, §9 and §11, with learning and privacy contracts in §10. The original Markdown audit has no stable page numbers. This reference lists the implemented surface; it does not create a new third-party REST API.

## Transport and authorization

HTTP routes in `openapi.yaml` are actual `src/app/api/**/route.ts` handlers. Password, recovery, learning, share and profile mutations are Next.js Server Actions. Invoke them through the shipped application or import the typed action in a compatible Next client; action IDs and transport details change with the build. There is no `/api/signin`, `/api/quiz/submit` or `/api/files/share` REST endpoint. Deploy clients and actions together, and refresh old tabs after rollout.

Account identity comes from the server-validated HttpOnly cookie: `__Host-MahadiLabs_session` in production, `MahadiLabs_session` in standalone local development. File/user IDs are targets, not authorization. Primary database reads decide session validity, revocation, sharing, quota admission and assessment finalization. An opaque `x-d1-bookmark` request header can guide consistency but is never an authentication credential.

Wrapped nonpublic API responses carry a server-generated `X-Request-ID`; a successful response can also carry `X-D1-Bookmark` when D1 was touched. Public curriculum responses contain neither those headers nor cookies. Do not record bearer cookies, OAuth codes, bookmarks, uploaded bytes or form contents in diagnostic logs.

## Actual HTTP endpoints

| Method and path | Authentication | Request / success | Failure or cache behavior |
|---|---|---|---|
| `GET /api/auth/google` | Public sign-in; `mode=link` needs current session and recent authentication | `next?` safe internal path, `mode?=signin|link`; 307 redirect and short-lived state/PKCE cookie | 429 with `Retry-After:900`; configuration/auth failures redirect to a local page. |
| `GET /api/auth/google/callback` | Pending OAuth browser state | `code`, `state`, optional provider `error`; verifies claims and provider subject, then 307 local redirect | Provider/code/state/link failures become bounded local error redirects. OAuth budget returns 429. |
| `GET /api/certificate/verify/{id}` | Public | 200 `{valid,courseName,recipientName,issuedAt,revoked}`; timestamp is Unix milliseconds | 404 `{valid:false}` for unknown/deleted/inconsistent issuance;503 generic error. Always no-store. |
| `POST /api/files/upload` | Cookie and exact application `Origin` | Raw bytes, explicit `Content-Length`, URL-encoded `X-File-Name`;201 `{ok:true,message}` | 400/401/403/409/411/413/415 with `{ok:false,message}`. Reserve before body consumption;1byte..10MiB. Private/no-store. |
| `GET /api/files/{id}` | Owner or explicit current recipient | Attachment; 200 full or 206 single byte range; optional `Range`, `If-Range`, `If-None-Match` | Authorization precedes 304. 401/404/410/416/503 as detailed in OpenAPI. Private/no-store; no public CORS. |
| `GET /api/curriculum/latest` | Public | `{version,url}` for current SHA-256-addressed metadata | No query parameters;400 for any query,503 unavailable. Public max-age60/SWR60. |
| `GET /api/curriculum/{version}` | Public | `{schemaVersion:1,modules:[{id,title,blurb,lessons:[{id,title,summary,minutes}]}]}`; quoted version ETag | Only current `sha256-`+64 lowercase hexadecimal characters version; 400 malformed/query, 404 stale, 503 unavailable. Exact matching ETag returns 304. Success public one year/immutable/SWR86400; errors private/no-store. No assessment keys or user data. |
| `GET /api/health` | Public | 200 `{status:"ok"}` liveness only; no D1 or object probe | No-store. Use protected readiness for dependencies. |
| `GET /api/health?ready=1` | Independent `HEALTH_CHECK_TOKEN` bearer | 200 `{status:"ok",ready:true,checks,metrics,storage,cleanup}` | 401 `{status:"error"}` unauthorized;503 degraded/error. R2 check establishes binding presence only. All no-store. |
| `POST /api/internal/maintenance` | Independent `CRON_SECRET` bearer | No body. Default hourly jobs; `x-maintenance-schedule:daily` computes yesterday UTC | 401 unauthorized;503 partial-step failure.200 can include failed object deletions; inspect individual jobs. No-store. |
| `POST /api/telemetry` | Exact app Origin, anonymous budgets | JSON `{event,release,digest?}` at most1KiB;204 accepted | 400/403/408/413/415/429, empty body. No raw error/stack/code/input/URL/account fields. No-store. |

Automatic framework HEAD/OPTIONS behavior is not a separate mutation contract. The independent runner Worker has its own static asset and postMessage protocol, documented in [IMPLEMENTATION_RUNNER.md](IMPLEMENTATION_RUNNER.md); it is not part of the authenticated app API.

## Complete Server Action inventory

`_previous` is the preceding `useActionState` state and is never authentication. Form fields are named exactly below. Every export is also cataloged under `x-next-server-actions` in OpenAPI; `tests/api-catalog.test.ts` fails if an action or real HTTP route is added/removed without updating that inventory, or if a cataloged action has no row under its module below.


### src/actions/quiz-submit.ts

| Action | Arguments |
|---|---|
| `beginQuiz` | `(scope: lesson / module / final, targetId)` |
| `submitQuiz` | `({attemptId,selections:[{questionId,chosenOptionId}]})` |

### src/app/actions/admin.ts

| Action | Arguments |
|---|---|
| `updateRole` | `(userId,role)` |
| `setLessonTimer` | `(userId,lessonId,timerOn)`: administrator turns one learner's study timer off or on for one lesson |
| `setLessonTimers` | `(userId,lessonIds,timerOn)`: same, for many lessons at once (one module or all) |
| `updateActive` | `(userId,active)` |
| `removeUser` | `(userId)` |
| `adminDeleteFile` | `(fileId)` |
| `revokeSessions` | `(userId)` |
| `approveRecovery` | `(requestId, reference)`: the reference the verified learner reads from the requesting browser |
| `rejectRecovery` | `(requestId)` |
| `checkUsernameAvailability` | `(rawUsername,currentUserId?)` |
| `updateUserUsername` | `(userId,rawUsername)` |
| `toggleLeaderboardVisibility` | `(userId,included:boolean)` |
| `adminDeleteFileCompletely` | `(fileId)`: any file ID, including reported or quarantined files that were not shared with administrators; deletes the row, which queues durable object cleanup, then attempts the R2 delete inline and leaves a failed delete to the maintenance sweep. `{ok:true,message}` or `{ok:false,message}` |
| `adminLiftQuarantine` | `(fileId)`: clears one file's quarantine flag and increments its version. `{ok:true,message}` or `{ok:false,message}` |
| `adminUpdateUserName` | `(userId,firstName,lastName)`: normalized full name 2–80 characters. `{ok,message,name?}` |
| `adminToggleForceNameChange` | `(userId,force:boolean)`: sets the learner's force-name-change flag. `{ok,message,forced}` |

### src/app/actions/sign-out.ts

| Action | Arguments |
|---|---|
| `signOut` | `()`: lean copy used by the shared nav; `auth.ts` `signOut` delegates to it |

### src/app/actions/auth.ts

| Action | Arguments |
|---|---|
| `deleteAccount` | `(_previous, FormData: confirmation=DELETE)` |
| `signUp` | `(_previous, FormData: username, name, password, confirm, next?)` |
| `signIn` | `(_previous, FormData: identity, password, next?)` |
| `signOut` | `()` |
| `changePassword` | `(_previous, FormData: current, next, confirm)` |
| `startPhoneVerification` | `(_previous, FormData: phone)` |
| `confirmPhoneVerification` | `(_previous, FormData: phone, code)` |
| `removeMyPhone` | `()` |
| `updateMyProfile` | `(_previous, FormData: name, school?)` |
| `updateMySecurityQuestions` | `(_previous, FormData: current, remove?=1 OR question1,question2,answer1,answer2)` |
| `startRecovery` | `(_previous, FormData: identity)` |
| `sendRecoveryPhoneCode` | `(_previous, FormData: identity)` |
| `requestAdminRecoveryHelp` | `(_previous, FormData: identity)` |
| `confirmRecovery` | `(_previous, FormData: identity,code,next,confirm)` |
| `confirmSecurityRecovery` | `(_previous, FormData: identity,question1,answer1,question2,answer2,next,confirm)` |
| `confirmAdminRecovery` | `(_previous, FormData: identity,next,confirm)` |
| `signOutAllDevices` | `()` |
| `signOutOtherDevices` | `()`: signed in; deletes every session of the learner except the current bearer and keeps this browser signed in. `{ok,count?,message?}` |

### src/app/actions/feedback.ts

| Action | Arguments |
|---|---|
| `submitFeedback` | `(message,screenshot?,clientMeta?)` |
| `removeFeedback` | `(id)` |

### src/app/actions/files.ts

| Action | Arguments |
|---|---|
| `uploadFile` | `(_previous, FormData: file); legacy compatibility path has1MiB parser cap` |
| `removeFile` | `(fileId)` |
| `renameOwnFile` | `(fileId,rawName)` |
| `shareOwnFileWithAdmin` | `(fileId)` |
| `shareOwnFileWithUser` | `(fileId,rawUsername)` |
| `revokeOwnFileShare` | `(fileId,shareKey:admin / user:<id>)` |
| `reportFile` | `(fileId,reason:10..500characters)` |
| `setFileQuarantine` | `(fileId,quarantined:boolean)` |

### src/app/actions/font-size.ts

| Action | Arguments |
|---|---|
| `saveFontPreferencesAction` | `({globalScale,localScales,activeScale})`: guests allowed; sets the one-year `pylabs_font_scale` cookie to `activeScale` clamped to 0.85–1.30 in 0.05 steps, and for a signed-in learner also stores `globalScale` (same clamp) and `localScales`. `{ok}` |
| `getServerFontScale` | `()`: reads that cookie; returns the clamped scale or 1.0 |
| `getAccountFontPreferences` | `()`: `{globalScale,localScales}` stored for the signed-in learner, or `null` for guests, no stored row or a read failure |

### src/app/actions/learn.ts

| Action | Arguments |
|---|---|
| `touchLesson` | `(lessonId, completed?)` |
| `submitExercise` | `({lessonId,code,reportedOutput?,hintsUsed?})` |
| `revealExerciseHint` | `(exerciseId, index)`: signed in; records `index + 1` hints used before returning the hint text |
| `revealExerciseSolution` | `(exerciseId)`: signed in; records the 0-XP solution reveal before returning the solution |
| `revealFlashcardAnswer` | `(questionId)`: guests allowed; `flashcards` rate budget; returns one card's answer and explanation |
| `submitWorkedExample` | `({lessonId,originalCode,currentCode,output,starterOutput?,expectedOutput?})`: signed in; `lessonId` must be a runnable worked-example ID `<lesson-id>#<caption or block index>`; `learning` rate budget. Browser-reported `output` without a traceback or `SyntaxError` earns +1 XP once per example ID. `{ok:true,data:{awarded,xpAwarded}}` |
| `recordPageVisit` | `(rewardKey: first_playground / first_reference / first_privacy / first_terms / first_bookmarks_visit / first_xp_tracker)`: signed in; +5 XP once per key. `{ok:true,data:{awarded,xpAwarded}}` |
| `submitQuiz` | `({attemptId,selections:[{questionId,chosenOptionId}]})` |
| `submitReview` | `({id,questionId,chosenOptionId,revision,curriculumRevision})` |
| `updateNote` | `(lessonId,body)` |
| `toggleSaved` | `(kind:lesson / reference / cheatsheet,targetId)` |
| `updateDailyGoal` | `(goal:integer1..10)` |
| `logPlaygroundRun` | `()` |

### src/app/actions/lesson-reveal.ts

| Action | Arguments |
|---|---|
| `revealLessonSecret` | `(lessonId, paths: 1..6 dotted paths such as exercises.0.solution)`: signed in; `learning` rate budget; returns the requested hint, solution, test or quiz-answer values from the server-only `lesson-secrets.json`, `null` for a path with nothing to reveal, and fails for an unknown lesson. Records no XP or progress |

### src/app/actions/notifications.ts

| Action | Arguments |
|---|---|
| `markNotificationReadAction` | `(notificationId)` |
| `markAllNotificationsReadAction` | `()` |
| `clearNotificationAction` | `(notificationId)` |
| `clearAllNotificationsAction` | `()` |
| `adminSendNotificationAction` | `(FormData: title,message,type?,targetType?,targetUsername?,targetUserId?,link?)` |
| `adminSendFeedbackSolutionAction` | `(FormData: userId,solutionMessage,feedbackMessage?,link?)` |
| `adminDeleteNotificationAction` | `(id)` |
| `getLatestNotificationsAction` | `()` |

### src/app/actions/playground.ts

| Action | Arguments |
|---|---|
| `savePlaygroundFile` | `({filename,code,fileId?,overwrite?,expectedVersion?})` |
| `loadPlaygroundFile` | `(fileId)` |
| `listPlaygroundFiles` | `()` |

### src/app/actions/theme.ts

| Action | Arguments |
|---|---|
| `toggleTheme` | `()` |
| `setThemeCookieAction` | `(next:light / dark)` |

### src/app/actions/timer.ts

| Action | Arguments |
|---|---|
| `checkTimerSession` | `()`: guests receive `{eligible:true,reason:"guest",activeSessions:0}`; a signed-in learner with two or more unexpired sessions is ineligible with `reason:"multi_device"`. `{eligible,reason?,activeSessions}` |
| `submitTimerCompletion` | `(timerKey: cheatsheet / docs, activeSeconds)`: signed in; `timer` rate budget; refused while the learner has two or more unexpired sessions. Browser-reported `activeSeconds` of at least 180 earns the timer's one-time award, 5 XP (cheatsheet) or 15 XP (docs). `{ok,xpAwarded,message?}` |

## Validation, results and safe retries

Authentication creates learners only. Usernames are normalized lowercase, 4–15 letters/digits/dot/hyphen/underscore beginning with a letter; display names are 4–30 characters. New passwords are 8–64 characters and require lower/uppercase, digit and symbol. Legacy sign-in permits existing hashes and upgrades them with credential CAS. Successful `signIn`/`signUp` return `{ok:true,data:{redirectTo}}`; callers perform a fresh document navigation after the cookie is written. Recovery method discovery uses a `stage` union; it is rate limited but does not promise perfect account-existence indistinguishability. Password-reset proofs are one-use, expiry-bound and atomically consumed with credential change and competing session/proof revocation.

`deleteAccount` requires the current learner session, a login within 15 minutes, exact `confirmation=DELETE` and the credentials rate budget. A conditional SQL delete rechecks the actual bearer in the same transaction. No client `userId` is used. It cascades account data and identifying feedback, queues R2 deletion, clears the cookie after commit and redirects. A stale session, failed mutation or operator account returns/refuses safely; see [DATA_RETENTION.md](DATA_RETENTION.md). Operator deletion requires a deliberate account-transfer/reprovisioning procedure.

`beginQuiz` issues an hour-lived attempt from canonical server-owned questions. `submitQuiz` strictly accepts only attemptId and selections; client scores/correctness/target IDs are rejected. Chosen option IDs are `<issued-question-id>:<zero-based-index>`. Missing answers are wrong; duplicate/unknown questions and options are invalid. One finalization is authoritative and a valid retry returns stored results without duplicate XP. Success is `{ok:true,data:{attemptId,score,total,seconds,xpEarned,answers,questions}}`, with finalized question explanations. Historical client-scored results do not qualify for certificates.

`xpEarned: number | null` is the immutable receipt added in v1.7.4. A nonnegative integer is the actual award at commit. Since migration 0024, only the learner's first verified attempt for a scope/target earns XP: max(2 × correct − 2 × incorrect, 0), with unanswered questions counted incorrect, plus a 10-point bonus when the attempt is perfect. Every later attempt records 0, including an improved or perfect retake. A valid retry of the same attempt returns that original number. Receipts committed before 0024 keep the earlier best-score award and are not rescored. `null` means the historical attempt predates receipt recording or was written by compatible older code; the UI reports unavailable instead of estimating. Apply migrations **0017_quiz_xp_awards.sql and 0024_first_attempt_quiz_xp.sql before the new app**. The generated learning-stats total remains the XP authority. The `AssessmentResult` schema is referenced only by the existing Server Action vendor catalog in OpenAPI; no quiz REST endpoint is added.

`submitExercise` strictly accepts lessonId,code,reportedOutput?,hintsUsed?; code/output each <=20,000 characters and hints 0–10. Practice receives zero verified XP. `submitReview` requires the current card ID, stable question ID, choice, schedule revision and curriculum revision; due-time/ownership/revision CAS prevents replayed schedule advancement. Notes are <=8,000 characters; daily goals 1–10; ordinary lesson views cannot undo completion.

The raw upload route accepts up to 10 MiB. The legacy `uploadFile` Server Action and Playground save share the framework's 1 MiB request parser ceiling, including transport overhead; use raw upload for larger accepted files. File admission validates the actual UTF-8/streamed byte count and content allowlist. Overwrite requires an owned file and expectedVersion at reservation and finalization. Shared Python opens read-only; Save a copy creates a new owned object. Success, duplicate-name and version-conflict action unions are documented in [API_CONTRACTS.md](API_CONTRACTS.md). A failed response after an uncertain upload requires refreshing state before retrying: external PUT operations are not automatically free or idempotent.

Notification actions return `{ok,error?,count?}`. Validate the acknowledgement before changing UI state. IDs must be positive safe integers and each individual mutation requires current visibility. Mark/read/dismiss retries are idempotent. Unread totals are independent of the 20-item feed. `getLatestNotificationsAction` returns an empty feed for signed-out visitors but throws a generic refresh error for database failure. Administrative notice titles <=120 characters, messages <=4,000; feedback replies <=3,000 and quoted feedback <=2,000. Links are safe internal paths or HTTPS without embedded credentials. Only the current exact administrator identity with fresh authentication can invoke admin actions; user role changes cannot create an arbitrary second administrator.

Feedback returns `{ok:true}` or `{ok:false,error}`. Message 1–2,000 characters; optional JPEG <=384 KiB decoded and <=1,600×1,600 pixels, with server-stripped image metadata. The 30-day policy is not anonymization. Anonymous and signed-in feedback share a durable 500-submission/32 MiB daily budget, independently of distributed request limits.

The theme actions set only the theme preference cookie and accept the application's `light`/`dark` theme values. They do not alter account permissions.

## Rate limits and consistency

Distributed fixed-window admission is an atomic conditional UPSERT, not an isolate-local map. Current limits apply separately to trusted edge IP and normalized HMAC account identifiers:

| Budget | IP / account | Window |
|---|---|---|
| Login | 60 / 10 | 15 minutes |
| Signup | 10 / 3 | 1 hour |
| Recovery discovery | 30 / 10 | 15 minutes |
| Reset confirmation | 30 / 5 | 15 minutes |
| SMS | 10 / 3 | 1 hour; also 1,000 global/day |
| OAuth | 30 / 20 | 15 minutes |
| Credentials / self-erasure | 30 / 10 | 15 minutes |
| Feedback | 10 / 5 | 1 hour |
| Learning writes | 6,000 / 600 | 1 hour |
| Playground activity | 6,000 / 120 | 1 hour |
| Client telemetry | 20 / 20 | 1 hour; also 2,000 global/hour |

Not every action supplies an account identifier. SMS discovery may enforce more than one identifier and consume both applicable checks. File admission separately enforces 30 PUTs/user/hour and durable byte/operation budgets. A sixth failed login is not guaranteed to hit the current 10/account budget; test the actual configured threshold rather than assuming 5. A blocked or unavailable limiter fails closed. Do not disable limits to accommodate a school NAT; tune edge protection and measure expected traffic first.

Private state is never made public merely to improve cache hit rate. D1 bookmarks and a request-scoped primary barrier after writes improve consistency but cannot relax authorization. See [D1_READ_REPLICAS.md](D1_READ_REPLICAS.md) and [CACHING_STRATEGY.md](CACHING_STRATEGY.md).

## Validation and maintenance

Run `pnpm docs:validate` to lint the actual OpenAPI 3.0.3 specification, and `pnpm exec vitest run tests/api-catalog.test.ts` for route/export inventory drift. OpenAPI includes action-only schemas intentionally unused by REST paths. Redocly's redirect-success and action-extension exceptions are documented in `redocly.yaml`; no fake 200 OAuth response or fictional REST path is inserted to silence those rules. Security, action, integration and browser tests remain necessary: a valid schema is not evidence that an endpoint was exercised.

## Catch-up aggregation

The hourly maintenance response includes `catchUp: {days:[{day,status,rows}],remaining,overLimit}`. After aggregating today UTC, it processes at most two missing or stale closed UTC days from the preceding 31 days, newest first. `remaining` reports outstanding dates in that bounded window. Busy leases defer work; any over-limit result produces an HTTP 503 maintenance failure instead of publishing truncated totals. A later safe retry resumes progress. Older historical rebuilds require an explicit, bounded operator procedure.
