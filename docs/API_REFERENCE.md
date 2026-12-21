# API reference, v2.0

Audit reference: original production audit §4, §9 and §11, with learning and privacy contracts in §10. The original Markdown audit has no stable page numbers. This reference lists the implemented surface; it does not create a new third-party REST API.

## Transport and authorization

HTTP routes in `openapi.yaml` are actual `src/app/api/**/route.ts` handlers. Password, recovery, learning, share and profile mutations are Next.js Server Actions. Invoke them through the shipped application or import the typed action in a compatible Next client; action IDs and transport details change with the build. There is no `/api/signin`, `/api/quiz/submit` or `/api/files/share` REST endpoint. Deploy clients and actions together, and refresh old tabs after rollout.

Account identity comes from the server-validated HttpOnly cookie: `__Host-MahadiLabs_session` in production, `MahadiLabs_session` in standalone local development. File/user IDs are targets, not authorization. Primary database reads decide session validity, revocation, sharing, quota admission and assessment finalization. An opaque `x-d1-bookmark` request header can guide consistency but is never an authentication credential.

Wrapped nonpublic API responses carry a server-generated `X-Request-ID`; a successful response can also carry `X-D1-Bookmark` when D1 was touched. Public curriculum responses contain neither those headers nor cookies. Do not record bearer cookies, OAuth codes, bookmarks, uploaded bytes or form contents in diagnostic logs.

## Actual HTTP endpoints

| Method and path | Authentication | Request / success | Failure or cache behavior |
|---|---|---|---|
| `POST /api/auth/google` (form from the Google button; `GET` only redirects to `/signin` or `/account` with no D1) | Public sign-in; `mode=link` needs current session and recent authentication | form fields `next?` safe internal path, `mode?=signin|link`; 303 redirect and short-lived state/PKCE cookie | 429 with `Retry-After:900`; configuration/auth failures redirect to a local page. |
| `GET /api/auth/google/callback` | Pending OAuth browser state | `code`, `state`, optional provider `error`; verifies claims and provider subject, then 307 local redirect | Provider/code/state/link failures become bounded local error redirects. OAuth budget returns 429. |
| `GET /api/certificate/verify/{id}` | Public | 200 `{valid,courseName,recipientName,issuedAt,revoked}`; timestamp is Unix milliseconds | 404 `{valid:false}` for unknown/deleted/inconsistent issuance;503 generic error. Always no-store. |
| `GET /api/classes/{id}/export` | The class teacher only (primary read) | 200 `text/csv` attachment `class-{id}-progress.csv`: name, join date (UTC), lessons completed, Lab tasks solved, answers shown, best lesson quiz scores; no usernames; formula-like cells prefixed with an apostrophe | 404 for a guest, member, other teacher or unknown id; 429 when the `classes` limit is spent. Private, no-store, nosniff. |
| `POST /api/files/upload` | Cookie and exact application `Origin` | Raw bytes, explicit `Content-Length`, URL-encoded `X-File-Name`;201 `{ok:true,message}` | 400/401/403/409/411/413/415 with `{ok:false,message}`. Reserve before body consumption;1byte..10MiB. Private/no-store. |
| `GET /api/files/{id}` | Owner or explicit current recipient | Attachment; 200 full or 206 single byte range; optional `Range`, `If-Range`, `If-None-Match` | Authorization precedes 304. 401/404/410/416/503 as detailed in OpenAPI. Private/no-store; no public CORS. |
| `GET /api/gallery` | Public | 200 `{items:[{id,title}]}`: up to 12 approved public code links for the Playground's Made by learners list, newest first; no names or file details | 503 `{error}` when the list cannot be read. Private, no-store for the browser; the Worker keeps a signed-out 200 for up to 5 minutes (`src/lib/edge-json-cache.ts`), signed-in requests read fresh. |
| `GET /api/health` | Public | 200 `{status:"ok"}` liveness only; no D1 or object probe | No-store. Use protected readiness for dependencies. |
| `GET /api/health?ready=1` | Independent `HEALTH_CHECK_TOKEN` bearer | 200 `{status:"ok",ready:true,checks,metrics,storage,cleanup,seasons}` | 401 `{status:"error"}` unauthorized;503 degraded/error. R2 check establishes binding presence only. All no-store. |
| `POST /api/internal/maintenance` | Independent `CRON_SECRET` bearer | No body. Hourly jobs; the first run after midnight UTC finalizes yesterday through catch-up | 401 unauthorized;503 partial-step failure.200 can include failed object deletions; inspect individual jobs. No-store. |
| `POST /api/telemetry` | Exact app Origin, anonymous budgets | JSON `{event,release,digest?}` at most1KiB;204 accepted | 400/403/408/413/415/429, empty body. No raw error/stack/code/input/URL/account fields. No-store. |

Automatic framework HEAD/OPTIONS behavior is not a separate mutation contract. The independent runner Worker has its own static asset and postMessage protocol, documented in [IMPLEMENTATION_RUNNER.md](IMPLEMENTATION_RUNNER.md); it is not part of the authenticated app API.

## Complete Server Action inventory

`_previous` is the preceding `useActionState` state and is never authentication. Form fields are named exactly below. Every export is also cataloged under `x-next-server-actions` in OpenAPI; `tests/api-catalog.test.ts` fails if an action or real HTTP route is added/removed without updating that inventory, or if a cataloged action has no row under its module below.


### src/actions/quiz-submit.ts

| Action | Arguments |
|---|---|
| `beginQuiz` | `(scope: lesson / module / final, targetId)` |
| `submitQuiz` | `({attemptId,selections:[{questionId,...QuizResponse}]})`: returns the `AssessmentResult` and `newAchievements` |

### src/app/actions/admin.ts

| Action | Arguments |
|---|---|
| `adminReplyToFeedback` | `(FormData: feedbackId,body)`: sends the feedback's author a one-time message and marks the feedback resolved |
| `adminSendMessage` | `(FormData: audience,username,body)`: sends a one-time message to every active learner (`audience=all`) or to one learner by username (`audience=one`) |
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
| `setMyLeaderboardVisibility` | `(show: boolean)` |
| `updateMySecurityQuestions` | `(_previous, FormData: current, remove?=1 OR question1,question2,answer1,answer2)` |
| `startRecovery` | `(_previous, FormData: identity)` |
| `sendRecoveryPhoneCode` | `(_previous, FormData: identity)` |
| `requestAdminRecoveryHelp` | `(_previous, FormData: identity)` |
| `confirmRecovery` | `(_previous, FormData: identity,code,next,confirm)` |
| `confirmSecurityRecovery` | `(_previous, FormData: identity,question1,answer1,question2,answer2,next,confirm)` |
| `confirmAdminRecovery` | `(_previous, FormData: identity,next,confirm)` |
| `signOutAllDevices` | `()` |
| `signOutOtherDevices` | `()`: signed in; deletes every session of the learner except the current bearer and keeps this browser signed in. `{ok,count?,message?}` |

### src/app/actions/classes.ts

Signed in for every action, with the `classes` budget (D1 exact: 120 an hour per address, 30 per account) before any write. The account always comes from the session; a class or member id from the form only names the row, and every teacher write is conditional on `teacher_id`. Class codes are 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, normalized before lookup.

| Action | Arguments |
|---|---|
| `createClassAction` | `(_previous, FormData: name)`: 1 to 80 characters; at most 10 classes per teacher. `{ok,message}` with the new code |
| `joinClassAction` | `(_previous, FormData: code)`: at most 60 learners per class and 10 classes per learner; never your own class. `{ok,message}` |
| `leaveClassAction` | `(FormData: classId)`: the signed-in learner leaves |
| `removeClassMemberAction` | `(FormData: classId,memberId)`: the teacher of that class only |
| `renewClassCodeAction` | `(FormData: classId)`: the teacher only; the old code stops working |
| `deleteClassAction` | `(FormData: classId)`: the teacher only; memberships and class shares go with it |
| `shareNoteWithClassAction` | `(noteId,classId)`: the note's owner, who teaches or is in the class (migration 0046) |
| `unshareNoteFromClassAction` | `(noteId,classId)`: the person who shared it or the teacher |
| `removeClassShareAction` | `(FormData: classId,itemId,kind)`: removes a shared file or note; the person who shared it or the teacher |
| `addClassAssignmentAction` | `(previousState,FormData: classId,kind,targetId,note?,dueOn?)`: the teacher only; the target must be in a released course, the note at most 280 characters, the due date YYYY-MM-DD; at most 100 per class (migration 0047) |
| `removeClassAssignmentAction` | `(FormData: classId,assignmentId)`: the teacher only |
| `setShareCommentAction` | `(FormData: classId,fileId,body)`: the teacher only, on a file a learner shared with the class; empty body deletes; at most 1,000 characters; only that learner and the teacher can read it (migration 0048) |
| `setClassBoardAction` | `(FormData: classId,enabled)`: the teacher only; switches the class board on or off (migration 0049) |

### src/app/actions/feedback.ts

| Action | Arguments |
|---|---|
| `submitFeedback` | `(message,screenshot?,clientMeta?)` |
| `removeFeedback` | `(id)` |

### src/app/actions/files.ts

| Action | Arguments |
|---|---|
| `removeFile` | `(fileId)` |
| `renameOwnFile` | `(fileId,rawName)` |
| `shareOwnFileWithAdmin` | `(fileId)` |
| `shareOwnFileWithUser` | `(fileId,rawUsername)` |
| `shareOwnFileWithClass` | `(fileId,classId)`: the owner, who teaches or is in the class; at most 200 files a class (migration 0046) |
| `listOwnFileShares` | `(fileId)` |
| `createOwnPublicLink` | `(fileId)` |
| `revokeOwnPublicLink` | `(fileId)` |
| `revokeOwnFileShare` | `(fileId,shareKey:admin / user:<id>)` |
| `reportFile` | `(fileId,reason:10..500characters)` |
| `reportPublicLink` | `(linkId,reason:10..500characters)` |
| `adminRevokePublicLinks` | `(fileId)` |
| `requestGalleryAction` | `(linkId,title:1..80characters)` |
| `withdrawGalleryAction` | `(linkId)` |
| `adminSetGalleryState` | `(linkId,state:approved-or-rejected,fileVersion)` |
| `createOwnFolder` | `(parent,name)`: makes a Drive folder and the folders on its way; at most 200 made folders, 6 deep (migration 0051) |
| `deleteOwnFolder` | `(path)`: removes an empty folder and the empty folders inside it |
| `moveOwnFile` | `(fileId,path)`: moves an owned file to one of the owner's folders, `''` for the top |
| `dismissFileReport` | `(fileId)` |
| `setFileQuarantine` | `(fileId,quarantined:boolean)` |

### src/app/actions/font-size.ts

| Action | Arguments |
|---|---|
| `saveFontPreferencesAction` | `({globalScale,localScales})`: signed-in learners only (a guest gets `{ok:false}` and the browser never calls it); stores `globalScale` clamped to 0.85–1.30 in 0.05 steps and `localScales` on the account. The browser writes the one-year `pylabs_font_scale` cookie itself. The root layout reads the cookie and the account copy through `src/lib/font-preferences.ts`, which is server-only and not an action. `{ok}` |

### src/app/actions/guest-practice-quiz.ts

| Action | Contract |
| --- | --- |
| `markGuestPractice` | `({scope:"lesson",targetId,questionIds,selections})`: no account needed; marks only the `questionIds` the browser drew from the lesson bank; marks a lesson quiz with the same marker as `submitQuiz` and returns `correct`, `total`, `perQuestion`, and the keyed `questions` and `answers` for the review, only after marking; writes no row, no XP, no review card; module exams, finals and placement exams are refused; limited per connection (`guestPractice`) |

### src/app/actions/learn.ts

| Action | Arguments |
|---|---|
| `touchLesson` | `(lessonId, completed?)`: returns `xpAwarded`, `newAchievements` (badge codes this call earned) and the lesson states of the lesson's module; a completion also returns `momentum` (`streak`, `goal`, `done`, `met`, `pct`), read on the display session for the lesson page |
| `viewLesson` | `(lessonId)` |
| `submitExercise` | `({lessonId,code,reportedOutput?,hintsUsed?,solutionViewed?,prediction?})`: `lessonId` may be a lesson, `practice:<labId>` or a Lab task `lab:<lessonId>:<taskId>`; returns `passed`, `newAchievements`, the submitted exercise's record and, for a Lab task the server did not pass, a `verdict` |
| `checkLabTrace` | `({taskId,cells})`: signed in; compares a "Trace it" table with the authored trace on the server and returns only the wrong cell coordinates; a right table is saved as practice; returns `newAchievements` |
| `checkLabTaskAsGuest` | `({lessonId,code,reportedOutput?,prediction?})`: no account needed; for a lesson Lab task `lab:<lessonId>:<taskId>` that is not a trace task, applies the same pass rule as `submitExercise` and returns `passed` and, when it fails a predict or refactor rule, a `verdict`; saves nothing, no XP; limited per connection (`guestPractice`, 1,200 an hour) |
| `checkLabTraceAsGuest` | `({taskId,cells})`: no account needed; compares a "Trace it" table with the authored trace and returns `passed` and only the wrong cell coordinates; saves nothing; limited per connection (`guestPractice`) |
| `startLabArrange` | `(taskId)`: signed in; for a write, complete, fix, refactor or challenge Lab task whose written hints were all revealed, returns the solution's non-empty lines in a seeded shuffle that is never the solved order, with ids `l0`, `l1`, ..., and `total` lines; `lines` is `null` for a solution under 3 or over 15 lines; saves nothing |
| `checkLabOrder` | `({taskId,order})`: signed in, hints used up; checks the shown ids in the learner's order (repeated lines are interchangeable) and returns `{correct,firstWrong}`, plus `code` for the editor only when right; saves nothing, no XP |
| `revealLabSolutionLines` | `({taskId,count})`: signed in; records a solution reveal exactly like `revealExerciseSolution`, then returns the solution up to its `count`th non-empty line with `shown` and `total`; no XP change |
| `revealExerciseHint` | `(exerciseId, index)`: signed in; records `index + 1` hints used before returning the hint text |
| `revealExerciseSolution` | `(exerciseId)`: signed in; records the solution reveal before returning the solution (a `predict` Lab task returns its output, a `trace` task also returns `rows`) |
| `revealFlashcardAnswer` | `(questionId)`: guests allowed; `flashcards` rate budget; returns one card's answer and explanation |
| `submitReview` | `({id,questionId,revision,curriculumRevision,...QuizResponse})`: returns `{correct,answer,question,newAchievements}`, the graded answer, the keyed question with its explanation and the badge codes the review earned |
| `gradeFlashcard` | `({questionId,known})`: guests allowed and get `saved:false`; `learning` rate budget; `known:false` puts the question in `review_items` at box 0, due now (a second press resets it, never a second row); `known:true` writes nothing; no XP |
| `getMyNote` | `(key)`: signed in; returns the learner's own note for a lesson id, `module:<id>`, `course:<id>` or `general` |
| `updateNote` | `(key,body)`: same keys; at most 8,000 characters; an empty body deletes the note, also one whose page is gone; returns `newAchievements` |
| `updateDailyGoal` | `(goal:integer1..10)` |

### src/app/actions/ai-hint.ts

| Action | Arguments |
|---|---|
| `requestAiHint` | `({exerciseId,code,error,shown})`: signed in, learning rate limit; code at most 4,000 characters. Returns a Workers AI hint (`source: "ai"`, with the learner's AI hints left today), a cached AI hint (`"cache"`, free) or the next written hint (`"written"`, with its index) when AI hints are switched off, the learner's daily allowance or the day's neuron budget is used, or the model fails. Records the hint as used; never awards XP; sends no learner field to the model |

### src/app/actions/lesson-reveal.ts

| Action | Arguments |
|---|---|
| `revealLessonSecret` | `(lessonId, paths: 1..6 dotted paths such as exercises.0.solution)`: signed in; `learning` rate budget; returns the requested hint, solution, expected-output or booster-quiz values from the server-only `lesson-secrets.json`, which holds only paths the lesson renderer references (never a scored lesson-quiz key), `null` for a path with nothing to reveal, and fails for an unknown lesson. Records no XP or progress |

### src/app/actions/messages.ts

| Action | Arguments |
|---|---|
| `claimMyMessages` | `()`: signed in with `pendingMessages` on the session row; `messages` rate budget; claims at most 5 waiting one-time messages (marked shown in the same statement) and returns `{id,body,createdAt}[]`; returns `[]` when nothing waits, the budget is spent or the claim fails |

### src/app/actions/playground.ts

| Action | Arguments |
|---|---|
| `savePlaygroundFile` | `({filename,code,fileId?,overwrite?,expectedVersion?,folder?})`: a new file goes into `folder` (the open program's Drive folder) |
| `loadPlaygroundFile` | `(fileId)`: also returns the file's `folder` for its owner |
| `listPlaygroundFiles` | `()` |
| `loadWorkspaceFiles` | `(folder)`: the owner's own files in that folder and the folders inside it for the Files panel, in one request: at most 40 files, 512 KB each and 1 MB in all, smallest first; UTF-8 text as text, other bytes as base64; one `playground` rate count and one storage-read count for the batch |

## Validation, results and safe retries

Authentication creates learners only. Usernames are normalized lowercase, 4–15 letters/digits/dot/hyphen/underscore beginning with a letter; display names are 4–30 characters. New passwords are 8–64 characters and require lower/uppercase, digit and symbol. Legacy sign-in permits existing hashes and upgrades them with credential CAS. Successful `signIn`/`signUp` return `{ok:true,data:{redirectTo}}`; callers perform a fresh document navigation after the cookie is written. Recovery method discovery uses a `stage` union; it is rate limited but does not promise perfect account-existence indistinguishability. Password-reset proofs are one-use, expiry-bound and atomically consumed with credential change and competing session/proof revocation.

`deleteAccount` requires the current learner session, a login within 15 minutes, exact `confirmation=DELETE` and the credentials rate budget. A conditional SQL delete rechecks the actual bearer in the same transaction. No client `userId` is used. It cascades account data and identifying feedback, queues R2 deletion, clears the cookie after commit and redirects. A stale session, failed mutation or operator account returns/refuses safely; see [DATA_RETENTION.md](DATA_RETENTION.md). Operator deletion requires a deliberate account-transfer/reprovisioning procedure.

`beginQuiz` issues an hour-lived attempt from canonical server-owned questions. `submitQuiz` strictly accepts only attemptId and selections; client scores/correctness/target IDs are rejected. Each selection is a questionId plus exactly one answer shape for that question's kind (`QuizResponse` in openapi.yaml, graded by `gradeResponse` in `src/lib/quiz-kinds.ts`): `chosenOptionId` for single choice, `<issued-question-id>:<zero-based-index>`; `truth` for true-false; `chosenOptionIds` for multi-select (exact set); `text` for fill-blank (surrounding whitespace trimmed, nothing else); `order` for order-lines (every line id once, compared by id); `matches` for match-output (each snippet at most once, all pairs right to count). Line and output ids are opaque and come from a fixed per-question shuffle, so they reveal no order. Missing answers are wrong; duplicate/unknown questions, options, line or output ids, and an answer shaped for another kind are invalid. Stored answers keep the validated `response` for the non-choice kinds. One finalization is authoritative and a valid retry returns stored results without duplicate XP. Success is `{ok:true,data:{attemptId,score,total,seconds,xpEarned,answers,questions}}`, with finalized question explanations. Historical client-scored results do not qualify for certificates.

`xpEarned: number | null` is the immutable receipt of the XP this attempt added. Since migration 0031 (XP plan X2) it is the sum of the attempt's `xp_ledger` rows: a lesson quiz pays 2 per correct answer of the learner's best score (at most 2 per question) plus 6 once for a perfect score, a module exam pays 40 once for a pass at 80% or more and 20 once for a perfect score, a course final pays 150 once for a pass, and a placement exam pays nothing. Each award pays only what the learner is not yet credited for (pre-switch best results are credited through the frozen `xp_award_baseline`), so a lower or equal retake records 0 and nothing is ever deducted. A valid retry of the same attempt returns the original number. Attempts finalized before 0031 keep their stored `xp_earned`; `null` means a historical attempt predates receipt recording and the UI reports unavailable instead of estimating. Apply **0031_xp_award_paths.sql together with the X2 app**. The ledger-backed learning-stats total remains the XP authority. The `AssessmentResult` schema is referenced only by the existing Server Action vendor catalog in OpenAPI; no quiz REST endpoint is added.

`submitExercise` strictly accepts lessonId,code,reportedOutput?,hintsUsed?,solutionViewed?,difficulty?,prediction?; a Lab task passes only on the server's rules (output, plus the typed prediction for `predict` and the source rule for `refactor`; `trace` tasks pass only through `checkLabTrace`, at most 40 rows of 6 cells of 80 characters); code/output each <=20,000 characters and hints 0–10. Practice receives zero verified XP. `submitReview` requires the current card ID, stable question ID, choice, schedule revision and curriculum revision; due-time/ownership/revision CAS prevents replayed schedule advancement. Notes are <=8,000 characters; daily goals 1–10; ordinary lesson views cannot undo completion.

The raw upload route accepts up to 25 MiB per file. Playground save is limited by the framework's 1 MiB request parser ceiling, including transport overhead; use raw upload for larger accepted files. File admission validates the actual UTF-8/streamed byte count and content allowlist. Overwrite requires an owned file and expectedVersion at reservation and finalization. Shared Python opens read-only; Save a copy creates a new owned object. The Playground's Share button (WI-19) saves the program to Drive first (a new program is named, `playground.py` by default) and then opens the same share dialog, using `listOwnFileShares`, `shareOwnFileWithUser`, `shareOwnFileWithAdmin` and `revokeOwnFileShare`; it adds no new grant path. The same dialog shares a file with a class the owner teaches or is in (`shareOwnFileWithClass`, migration 0046); `listOwnFileShares` then lists it as `class:<id>` with the class name, and `revokeOwnFileShare` removes it. Everyone in that class and its teacher can download it through `canDownloadFile`. A public read-only link (WI-19 step 2, migration 0042) exists only after the owner presses Make a public link (`createOwnPublicLink`): Python files of at most 20 KB, at most 20 active links per learner, one per file, a 22-character random id. `/p/{id}` shows the file as it is now, read-only, to anyone, with noindex, private no-store and a per-IP open budget; a turned-off, quarantined, deactivated, renamed-away or oversized link answers 404. The owner turns it off with `revokeOwnPublicLink`, an administrator with `adminRevokePublicLinks` on the reports page, and a signed-in reader reports it with `reportPublicLink` into the file report queue. The owner may ask for a link to appear in the Made by learners gallery on `/playground` (`requestGalleryAction` with a 1 to 80 character title, `withdrawGalleryAction`, migration 0050); only the exact administrator approves or rejects it (`adminSetGalleryState`, recent authentication), naming the file version they read. The gallery lists at most 60 approved programs by title and size, never a name, and drops a program at once when its link is turned off, its file is edited, quarantined or no longer Python, or its owner is deactivated. Success, duplicate-name and version-conflict action unions are documented in [API_CONTRACTS.md](API_CONTRACTS.md). A failed response after an uncertain upload requires refreshing state before retrying: external PUT operations are not automatically free or idempotent.

One-time messages replaced notifications (migration 0037). `adminReplyToFeedback(FormData: feedbackId,body)` in `src/app/actions/admin.ts` requires the current exact administrator with fresh authentication and the admin rate budget; the feedback must exist and still belong to a learner, and the body is 1 to 2,000 plain-text characters. It sends the message and marks the feedback resolved, returning `{ok,error?}`. A message is shown once: `claimMyMessages` marks it shown as it returns it, so a retry after a lost response does not show it again. Only the current exact administrator identity with fresh authentication can invoke admin actions; user role changes cannot create an arbitrary second administrator.

Feedback returns `{ok:true}` or `{ok:false,error}`. Message 1–2,000 characters; optional JPEG <=384 KiB decoded and <=1,600×1,600 pixels, with server-stripped image metadata. The 30-day policy is not anonymization. Anonymous and signed-in feedback share a durable 500-submission/32 MiB daily budget, independently of distributed request limits.

The theme button writes the `MahadiLabs_theme` cookie in the browser (`light` or `dark`); it calls no Server Action.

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

The hourly response also includes `seasons: {seasons:[{seasonId,status,rows}],remaining,attention}` from the leaderboard season close (`src/jobs/season-close.ts`, XP plan X4). It closes at most two ended seasons per run, oldest first, once a season has been over for an hour: both final-standings archives and `seasons.closed_at` are written in one atomic batch, so a season is never published half archived, and a closed season is never rewritten (`already-closed`). `remaining` counts ended seasons still open, so a missed close is caught up on later runs. A season over its row limit (`over-limit`) or a batch that did not close it (`deferred`) sets `attention` and fails the run with HTTP 503 and step `season_close_deferred`. Readiness (`GET /api/health?ready=1`) adds `seasons: {overdue}` and reports degraded while an ended season with awards is still open a day after its end.
