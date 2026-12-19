<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes, APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev`, verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# PyLabs, v2.0 security and operations invariants

This is the operating manual for the hardened source release. The implementation record is docs/SECURITY_AUDIT_SUMMARY.md; deployment acceptance is docs/DEPLOYMENT_CHECKLIST.md. The original 42/100 audit remains a historical baseline, not a passing launch certificate.

## Runtime and deployment

- Production is OpenNext on Cloudflare Workers with native DB (D1), BUCKET (R2), and ASSETS bindings. Keep the application on the Next Node runtime. The small Web-API-only src/middleware.ts deliberately retains Edge middleware while this pinned OpenNext adapter treats Node Proxy as experimental; do not add a competing src/proxy.ts.
- Read the installed Next documentation before framework changes. Pin dependencies, use the lockfile, and validate the actual generated Worker.
- Never statically import better-sqlite3 in app code or add it to serverExternalPackages. The local native driver must remain opaque/lazy. Never add an S3 SDK or R2 access-key path.
- Missing production bindings fail closed. ALLOW_LOCAL_DATABASE/ALLOW_LOCAL_STORAGE permit explicitly selected standalone Node tests only and must never be deployed to Workers.
- Generated native environment types are in cloudflare-env.d.ts and checked through tsconfig.worker.json. Keep them isolated from browser DOM globals. Regenerate with pnpm cf:types and check CI drift.
- Production and staging have separate Workers, D1, R2, OAuth callbacks and secrets. NEXT_PUBLIC_* variables are build inputs and must match the selected environment.
- D1 cost means native rows scanned/written, not queries, returned rows or active users. Use `pnpm benchmark:d1:reads` for local native evidence and hosted Row Metrics for actual usage. Migration 0016 owns playground counters and partial history indexes; exact unread/rank/history-dependent costs remain documented.
- No code-only change proves 10,000-learner capacity. Record hosted runtime, load, backup/rollback, monitoring, mobile and accessibility gates separately.

## Database consistency

- No runtime DDL. migrations/*.sql own schema; existing applied migrations are immutable. New migrations use unique numeric sequence names.
- All exported query functions remain async and callers await them. One driver boundary, src/db/client.ts, normalizes affected rows and inserted IDs.
- D1 has no interactive transaction callback. Use conditional SQL/UPSERT, affected-row checks, or bounded rawBatch/runAtomic builders. Never hold a database transaction across R2/network work.
- The local SQLite multi-statement transaction executes synchronously, with no await allowing unrelated work to enter it. Do not reintroduce manual BEGIN/await sequences on a shared connection.
- Respect D1's 100-bound-parameter statement budget. Review row-read/write cost and query plans, not only output size.
- Ordinary lesson views cannot undo completion. Activity timestamps are milliseconds; touchUser conditionally throttles at 300,000ms.
- Ranking/admin pages use indexed incremental summaries, not global attempt-history scans. Rank lookup covers all eligible learners. Native primary consistency takes precedence over stale authorization caches.
- Learning writes check badges with `syncAchievementsFor(userId, movedStats)`, naming only the stats the write can change; it reads earned codes first and loads only what unearned badges need. The full `syncAchievements` is for the achievements page. Learning pages read their slice of progress with `progressFor`; the full `progressSnapshot` is for pages that show everything (course, dashboard, hubs, final exam).
- One-time learner messages (`user_messages`, migration 0037) replace notifications: each is shown once, in a dialog after the next page load, and claimed atomically on display (`shown_at`, read back by RETURNING). `users.pending_messages` is kept by the send and claim writers so pages learn of a message from the users row they already read. No polling, inbox page, bell or badge. Rows cascade on erasure; deleting the feedback keeps the message and clears its link.
- Do not restore archived sessions, OTPs or forged quiz authority during import/recovery. Current full backups use D1-native tools and matching R2 recovery, not the legacy import script.

## P2 database, caching and module ownership

- Preserve applied migrations 0001–0013. P2 additions are 0014_performance_indexes.sql and 0015_summary_tables.sql; never recycle existing 0010/0011 numbers. No startup DDL or competing writable XP total.
- Canonical user_learning_stats remains the verified XP authority. user_learning_totals is a derived view, and coding completion remains practice. Daily XP begins at the migration; historical award dates must not be invented. Per-user summary/cache rows cascade on erasure.
- Summary jobs claim bounded database leases. Hourly work aggregates today and catches up at most two missing/stale closed UTC days from the preceding 31 days. Inspect catchUp.remaining, busy leases and over-limit errors. Never publish a truncated aggregate as complete.
- Native read replication uses the existing logical DB binding and D1 Sessions. Never create an unrelated DB_READ database or claim a timer proves replica freshness. Request-scoped sessions/bookmarks are isolated with AsyncLocalStorage; no session object or bookmark is global across learners.
- Authentication, revocation, file grants, quotas, certificate validity and mutation decisions stay on primary. Display-only read helpers may use the request-owned session; a completed primary write invalidates the read cursor and forces the next display read through first-primary. A retained prepared builder must not bypass that barrier.
- Domain implementations live in src/db/queries/users, auth, sessions, learning, files, messages, certificates, analytics, admin and feedback. Import the owning module for new callers. Compatibility re-exports preserve old consumers; avoid a new central implementation file or circular domain dependencies.
- Public caching is restricted to fingerprinted static assets and explicitly projected curriculum metadata. The content-addressed curriculum contains no questions, keys, exercises, solutions or learner data. Public responses carry no cookies, request IDs or D1 bookmarks. Errors and all personalized HTML/files/mutations remain private/no-store.
- Cache purge is an operator action with an optional narrowly scoped credential. Versioned URLs prevent mixing payload revisions; purging edge caches does not delete copies already held by browsers. Do not apply stale-while-revalidate to authenticated dashboard HTML containing CSP nonces.
- Read installed framework docs when tuning React Compiler or Tailwind. Keep actual server dashboard sections streamed with Suspense instead of inventing heavy client charts. Measure emitted browser chunks and the actual deployable Worker separately; a compiler flag is not a latency result.

## Authentication and assessment trust

- Only the exact ADMIN_EMAIL identity is an administrator. Stale admin roles are demoted. Destructive/admin and recovery-enrollment operations require recent authentication.
- Sessions use host-only Secure/HttpOnly/SameSite=Lax cookies in production; the database stores only token digests. A learner session is a 30-day sliding window: the existing throttled session write moves `expires_at` 30 days ahead, and the middleware renews the cookie at most daily on page GETs outside `/api/`, with no database access (`src/lib/session-cookie.ts`). Operator sessions keep 8 hours absolute and 30 minutes idle and never slide. Password/channel changes and reset proof consumption revoke competing bearers atomically.
- New PBKDF2 hashes are versioned. Target 600,000 rounds, prove the actual selected cost with workerd and hosted CPU tests, and require production attestation. Legacy hashes verify and upgrade with credential CAS. Never silently weaken a work factor on failure.
- Authentication, SMS, feedback, telemetry and learning writes enforce distributed budgets before expensive work. The frequent learner budgets (the per-IP budgets of learning, Playground, message and font-preference actions, and the per-account budgets of the last three) use the Workers rate-limit bindings in `wrangler.jsonc`, approximate per location, to save D1 writes; the learning account budget and every security budget stay exact D1 counts (src/lib/rate-limit.ts). Do not trust client-forwarded IP headers; production CF-Connecting-IP is edge-supplied. Edge bot/WAF protection is additionally required for high-cardinality abuse.
- SMS is HTTPS, bounded and fail-closed. Never log OTPs, phone numbers or SMS bodies. The explicit loopback test gateway cannot operate in workerd.
- Absent learner emails use reserved .invalid addresses. Google does not silently link to a password account by matching email; explicit logged-in account linking is required.
- Only choices belonging to a server-issued, unexpired, owned assessment can be finalized. Score, correctness, target, question revision and awards are server-owned. Atomic one-time finalization and bounded XP are mandatory.
- Since migration 0031 every XP award is an `xp_ledger` row written by src/lib/xp/ledger.ts in the request that earns it (lesson completion, lesson quizzes, module exams, course finals; XP_SEASONS_PLAN.md section 3); no SQL trigger pays XP. Quiz awards and the verified attempt commit in one batch guarded by the open issued attempt, and the attempt's receipt is the sum of its ledger keys (`xp_in_ledger = 1`). Pre-0031 attempts keep their immutable xp_earned; historical NULL means unknown, never reconstruct an award from final score. Retakes pay only the improvement over credit (frozen `xp_award_baseline` plus ledger rows). Read award results by RETURNING or key, never by D1 change counts. Selected answers need visible and semantic state; signed-in answer keys stay hidden until finalization.
- Browser code/output never proves mastery. Exercise completion is self-reported practice, with no verified exercise XP. There are no progression locks: every released course, module, Lab, lesson quiz, module exam and course final is open from the start, and no server action refuses work because of course progress (owner decision 2026-11-28). Labs, exercises, review, quizzes and exams still require sign-in because grading, saves and XP are server-owned; guests see a plain sign-in prompt (no lock icon), while lessons, worked examples and the playground stay open and earn nothing. A placement exam is an optional skill check and unlocks nothing. Certificates use the shared80% verified final policy and immutable random issuance/name/date/hash records; public lookup returns minimal fields.
- Review choices require stable question identities, revision, due time and a conditional schedule update. Replays cannot advance a card.

## XP ledger, seasons and leaderboards

The design and owner decisions are in docs/XP_SEASONS_PLAN.md; the schema, deploy order and rollback stance for migrations 0030 to 0034 are in docs/DATABASE_AND_MIGRATIONS.md.

- `xp_ledger` is the only record of an award: positive integer amounts (zero only for the closed 0030 `legacy` key markers), a unique idempotency key, never updated, removed only by the users cascade on erasure. src/lib/xp/ledger.ts is its only writer. `user_learning_stats.xp` is the lifetime authority and changes only through the ledger insert trigger; its guard refuses any other change. Never delete, edit or offset ledger rows to correct XP, and never add a second writable XP total; repair forward with a new migration.
- XP rewards verified learning only, with the amounts in src/lib/xp/rules.ts (XP_SEASONS_PLAN.md section 3): lesson completion once, lesson quiz correct answers and perfect bonus, module exam pass and perfect bonus, course final pass. Lab tasks, streaks, achievements and placement exams earn 0 XP. No negative XP, no penalties, no first-attempt-only rule. Change the amounts only at a season boundary, and keep pages reading XP_TABLE instead of restating numbers.
- `xp_award_baseline` is frozen by 0031: it credits pre-switch best results so a retake pays only the improvement and nothing earned before the switch is paid again. Never insert, edit or recompute baseline rows.
- Seasons are fixed UTC thirds (S1 January to April, S2 May to August, S3 September to December), ids `YYYY-Sn`. The ledger's `season_id` is generated from `created_at` in UTC; writers never stamp it. Compute ids, bounds and labels only with src/lib/xp/seasons.ts, never with local time or a second calendar.
- `user_season_course_xp` and `user_season_xp` are derived by the ledger trigger and guarded to equal the ledger. They are display summaries, never a writable total; a wrong summary means a wrong ledger row.
- Season and all-time boards read on primary and rank by XP, then lessons completed, then earliest to reach that XP, then user id. Eligibility (`included`, active account) and erasure are a privacy boundary: never serve a board, rank or badge from a replica or a cache that outlives a name change, exclusion or erasure.
- Each board (all time, a season across courses, a season course) is one `board_snapshot` row holding its top 100 (migration 0040, Phase 8 S13), rebuilt by the first visit of each UTC hour with one conditional UPDATE. Pages show the first 20; a viewer is placed by their own live row against the stored learners, and below the stored 100 gets no rank number, only the XP to reach it. Triggers on `user_learning_stats` remove a hidden, deactivated or erased learner from every stored board and apply a rename in the same write, so no board shows or counts them afterwards. Never count every learner ahead of a viewer on a page visit, and never store a learner's rank.
- The hourly maintenance run closes a season an hour after it ends (src/jobs/season-close.ts): one lease per season, one atomic batch that writes both archives and sets `closed_at`, at most two due seasons per run, oldest first. Never publish a partial archive as final standings. A closed season is final: the guards refuse reopening it, editing its archive or a late award into it. A wrong close is an incident recovered from a matched snapshot in new resources, not a row edit.
- `season_archive` and `season_course_archive` hold user id, rank and XP only, never names or other profile fields. Names are read at display time, so renames, exclusion and erasure apply to past seasons at once. Erased learners leave through ON DELETE CASCADE and ranks below them are never renumbered.
- Season badges are a display-time view of the course archives (top 3, top 10, top 10% by src/lib/xp/badges.ts), shown only while the learner is eligible. There is no badge table and no XP is attached; the overall board earns none.
- Levels come from lifetime XP through src/lib/xp/levels.ts (level n at 25 * n * (n + 1) XP) and are never stored. XP toasts and level-up moments are display only: they never award, poll or claim a rank change.
- Pre-ledger XP tables and notifications were dropped by 0037 (owner, 2026-12-07). Never recreate them or read history from them; XP history is the ledger.

## Python and browser boundaries

- Mounting an editor starts warming the runner iframe and Python assets immediately, so the interpreter is ready by the time a learner clicks Run. Replenishment is allowed while visible editor leases exist; final unmount and pagehide reset activation, including BFCache returns. The standard library uses the pinned extensionless stdlib resource with inline disposition; never redirect it to a ZIP download URL.
- Learner Python executes only in a disposable module Worker hosted by an independent runner origin inside a sandboxed iframe. It must never run in the authenticated application origin, its DOM, or its Worker context.
- Validate exact parent/runner origins, message source, runID and random capability token; allow no arbitrary URL/query. Send only bounded code, stdin and execution results, never app cookies/tokens/user records.
- Parent and runner-frame watchdogs terminate runaway execution. Each complete program run consumes an unused interpreter and retains it through all input prompts; one clean interpreter may be prewarmed behind a persistent trusted iframe coordinator. Never reuse an interpreter for a separate program after it has executed learner code. Input responses resume the same execution and must never replay source. Stop disposes execution resources. Python tracing is not a security timeout. Stream only bounded, rate-bounded text with current source/origin/session/run/capability checks.
- Live input uses feature-tested JSPI with a real suspension probe; unsupported browsers use explicit batch stdin, with no automatic rerun. User-visible Starting/Running/Waiting/Finished state is separate from background preparation. One bounded prompt at a time is matched by origin/source/session/capability/run/prompt identifiers; answers and source must never enter logs. A Run sends no request to the app, for guests and signed-in learners alike, and never per answer (owner decision 2026-12-09: the per-Run log was the request Workers Free terminated most). The Tinkerer badge is retired: holders keep it, nobody new earns it.
- The normal active elapsed budget is five seconds, an input wait is bounded to 120 seconds, and an independent absolute program lifetime is bounded to 300 seconds. Input transitions never extend that absolute deadline. Both parent and runner frame enforce timeouts; the frame checks suspended-worker responsiveness. These are elapsed/response watchdogs, not a rigorous CPU quota. Stop and pagehide/final editor unmount terminate running or waiting programs. A brief hidden-tab interval retains existing resources under their timers; focus alone must not revive an expired coordinator.
- Playground Run/input/Stop must keep the editor and terminal mounted. Retain prior output until current output/input/result arrives, label it clearly, and keep control dimensions stable. Focus and scroll input within the terminal without moving the page. Saving is explicit (Save or Ctrl+S, no autosave); a save returns updated file metadata directly; do not revalidate paths from it and refresh the active program. Serialize/coalesce saves, read draft and committed version at dispatch, and reject stale UI responses after document switches or unmount. Do not pretend this cancels a committed PUT. A same-tab dirty revision may refresh only an active Drive page, including cached Back/Forward returns; never refresh the running Playground. Drive reads current authorized data when opened.
- A Playground Run may carry the learner's workspace files (`files` in the request, at most 60 files and 4 MiB of relative paths, validated by `validWorkspaceFiles` in the parent, the frame and the Worker). The disposable interpreter copies them into its own in-memory working folder before learner code runs and returns only files it created, changed or deleted there (at most 30 files and 2 MiB). Lessons, Labs and grading send no files and get none back. Drive files reach the Playground through one `loadWorkspaceFiles` request a visit, never one a Run; files added from the computer never leave the browser until the learner saves one.
- Runner has no app bindings, auth routes or credentials. Self-hosted pinned Pyodide assets have verified hashes and licenses. Do not broaden egress to allow user-selected package URLs.
- All code surfaces share bounded output publication at animation-frame cadence, with a timer fallback when frames are unavailable. Flush before input and Stop; flush or replace with the complete returned transcript at finalization. Dispose pending publications on cancellation/unmount, and never use UI scheduling to change runner watchdogs. Prepared Runs may show Running directly; background preparation must not flash Starting or create additional activity records.
- Exercise grading and progress persistence have separate lifetimes. Release Run/Stop ownership once local grading finishes; a slow save must not hold execution busy or erase its verdict. Cancelled grading is not a failed practice attempt and must not invoke persistence. Successful practice saves return their snapshot/zero XP without path revalidation. Mark same-tab learning views dirty, then refresh only upon actual navigation or BFCache restoration, never when a delayed save settles in a current editor. Bound route metadata; do not add polling, cross-tab claims or automatic save retries. Reject stale parent save-status responses and apply refreshed progress without discarding drafts. Explicit lesson-completion controls still update their server-rendered badges.
- Keep the shared CodeMirror loader deduplicated, timeout-bounded and retryable after failed assets. Long snippets use a finite viewport; clear an error by its retained line handle rather than scanning every line on each Run. Preserve native editor labels, Escape navigation, shortcuts and the named textarea fallback.
- Interpreter memory limits cannot be guaranteed per process by browserJavaScript. Test memory-pressure behavior on target browsers; do not advertise a hard memory quota that does not exist.
- CSP nonces are unique per response, with server-rendered nonce propagation. Do not allow production unsafe-eval/unsafe-inline scripts. Keep styles needed by bounded React style attributes and verify editor/hydration.
- Static Next chunks retain Access-Control-Allow-Origin:*; user data/files never inherit public CORS. Explicit external embedding is restricted to public tool routes.
- Vendored CodeMirror/Pyodide code is integrity-checked and excluded from applicationlint; changing a manifest requires reviewing the pinned upstream release.

## Storage, privacy and accessibility

- Reserve capacity atomically before consuming an upload stream/performing a PUT. Per-file 25 MiB (owner decision 2026-12-07; the uploader also holds 10 files and 25 MiB per batch), per-user 100 MiB and global 9,800,000,000-byte retained caps include reservations, old overwrite versions and objects awaiting deletion.
- Never erase historical PUT consumption on file/account deletion. MonthlyClassA900,000 and ClassB9,000,000 budgets and30PUTs/user/hour cover overwrite/retry paths. DELETE is free; retained storage is not monthly upload turnover.
- Every object has an immutable key, inventory record and durable cleanup path. Overwrites require expectedVersion at admission and finalization. Failed deletes remain unreconciled/dead-lettered; no catch that reports success.
- Existing databases require verified real R2 inventory/billing baseline before storage access is unlocked. The sweeper only owns this application's dedicatedbucket. STORAGE_PAUSED is a rolled-out flag, not cancellation of in-flight work.
- Downloads authenticate/authorize before R2, range or 304. Always attachment, nosniff and private,no-store. Shared Python opens read-only with Save a copy; never auto-execute a shared file. A file shared with a class (migration 0046) is downloadable by that class's teacher and members through the same `canDownloadFile` rule, never by anyone else.
- The operator-approved upload allowlist contains all 56 extensions in src/lib/storage.ts, including documents, macros, images, web files and archives. The picker and both upload paths must use this single policy. Stream binary bytes without text/NUL rejection, preserve exact length checks and recognizable executable-prefix rejection, and never render or extract uploads in the app origin. This policy does not provide malware scanning. Existing quarantine flags remain authoritative; do not bulk-release flags without reliable provenance. Reporting does not grant administrators blanket private-file access.
- Account erasure queues objects before deleting metadata and erases identifying feedback. Retention jobs are bounded/idempotent; backup retention and deletion replay are operational obligations.
- Self-service erasure requires a recent authenticated learner, exact typed intent, rate limiting and a same-statement current-bearer check. Clear the cookie only after commit. Sole operator deletion needs a controlled transfer. Never replace linked feedback erasure with NULL-only pseudonymization of identifying free text.
- Logs/telemetry must use field allowlists. Never record tokens, OTPs, request bodies, learner code, arbitrary error stacks or full URLs/querystrings. Provider log redaction/access must be verified separately.
- API request IDs are generated by the server. Treat input D1 bookmarks as bounded opaque consistency hints, never identity. Public liveness performs no dependency I/O; protected readiness reports ok/degraded/error and checks R2 binding presence, not a live provider write.
- Notes are written in the dock modal, not on lesson pages. A note key is a lesson id, `module:<id>`, `course:<id>` or `general` (`src/lib/note-context.ts`), stored in `notes.lesson_id`; a page declares its key with `<NoteScope>` and no page reads a note on render except `/notes` and a class page, which shows only notes their owners shared with that class (migration 0046).
- Use semantic controls, associated labels, bounded aria-live status, focus-visible styles and keyboard exit. Preserve drafts on Escape. Test browser and assistive-technology behavior without claiming unmeasured compliance.
- Privacy/terms must match implemented retention and supported learner ages. Do not invent a verified guardian-consent flow, an institutional agreement, a mailbox or regulatory compliance. Preserve a published support channel that remains usable after account deletion.

## UI and design tokens

- Read docs/DESIGN_SYSTEM.md ("Rules for agents") before changing any UI. It lists the only colour tokens that exist and says which family, step, text size, spacing, radius and shadow to use where.
- Colour: choose the family by meaning (primary, success, warning, danger, highlight, info), then the step by job (bg-X solid, text-X-foreground on it, text-X-text coloured text, bg-X-subtle tint, border-X-border). Neutrals are background, muted, card, popover, border, border-subtle, foreground, muted-foreground. Code text uses text-syn-*.
- Never write a colour value, a Tailwind default-palette class (bg-slate-100, text-emerald-600, bg-white), an opacity modifier on a colour token (bg-primary/10; bg-scrim is the one exception), a dark: colour class, or a pixel text size (text-[11px]). tests/theme-tokens.test.ts fails on each.
- Colour values exist only in src/app/globals.css. A new colour or a new strength is a new named token in both :root and .dark and needs owner approval; do not edit token values to restyle one screen.
- Code is one face and one weight: `font-mono` is JetBrains Mono at weight 500 with keywords and defined names at 700, no ligatures. Code stands on `bg-code-ground` (white in light, the theme's `--background` in dark), never on `bg-muted`; its colours are the syn tokens, one hue a role, AA in light and 5.8:1 in dark, never violet.
- Text and space come from `src/app/system.css` and nowhere else (docs/DESIGN_SYSTEM.md, Type and Space). Home is the source of the scale: never restyle Home, the header, the footer or the parts it shares without the owner. Elsewhere h1 is `text-page` (`text-headline` on Courses, a course and beside a gate), h2 `text-title`, h3 `text-subtitle`, the name of a thing in a list `text-item`; never add a weight, leading or tracking to a role. Space inside a component is 0.5, 1, 1.5, 2, 3 or 4; between things it is `panel`, `block`, `group`, `section`, `band` or `column`. A page's root is `page-stack`. Controls are 44px on touch: the kit, `row-link`, `text-link` and `press` grow by themselves, a control of your own gets `tap`.
- Pages are laid out on `frame` (3 / 9, 6 / 6 or 8 / 4 columns, nothing else) and start with `PageHero`. Lesson text is `text-base` in ink; ledes, descriptions, help and empty states are `text-base text-muted-foreground`; `text-sm text-muted-foreground` is for metadata. The edge of a field or an outline button is `border-input`.

## UI speed

- docs/DESIGN_SYSTEM.md ("Speed") is binding and tests/ui-rules.test.ts holds most of it. A rule that fails means the code changes, not the rule.
- Link with `@/components/link`, never `next/link`: every page is rendered on demand, so a prefetch is a server render and D1 reads, and it happens only when a reader reaches for the link.
- No animation or 3D library (`motion`, `gsap`, `three`) and no `zod`, curriculum index, changelog or assessment contract in a client component at any import depth. A constant a form needs gets a file of its own.
- What every page carries imports no menu, popover, dialog, select or toast; wrap it in `OnIntent` with one trigger component for before and after loading.
- Snippet editors are built by `buildWhenNear` only. Never build editors in the task that loaded CodeMirror, and never mount one for code that is not editable or runnable (`PythonCode`, `.code-still`).
- Read the scroll with `useScrollFrame` (read, then return the writes), set a scroll-driven custom property on the element that uses it, and never make `body` or `html` the subject of `:has()`. A page at rest asks for no animation frames.
- A UI change is finished when it meets docs/DESIGN_SYSTEM.md ("Definition of done"): the rule tests, `pnpm audit:ui` on the changed pages with no new FAIL, both themes at 1366x610 and 390x844, and, for a browse page, the taste gate. Findings listed there as deliberate are not work to do.

## URLs

- Every page address starts with its section and names the course without a version (2026-12-07): `/courses/{course}/{module}/{lesson}`, `/labs/...`, `/quizzes/...` (lesson quiz, `{module}/exam`, `final-exam`, `placement-exam`), `/cheatsheets/{course}/{module}`, `/certificates/{course}`, `/guide`. Build them only with `src/lib/course-url.ts` (pure, safe in client components) or `src/lib/routes.ts` (server only, looks up the course of a lesson or module). Client components never import `routes.ts` or the curriculum: the server page passes hrefs as props, or the component reads `usePathname()`.
- Stored ids never change: course ids keep their `-v1`, and quiz targets, XP keys and certificate rows keep their ids. `/certificate/verify/{id}` is printed on certificates and never moves.
- Pre-2026-12-07 singular addresses answer only from a small `route.ts` 308 handler in their old folder (`src/lib/legacy-routes.ts`), never from a growing `next.config.ts` list. `tests/legacy-paths.test.ts` fails on a new link to an old path; `exam`, `final-exam` and `placement-exam` stay reserved segments.
- Labs appear only in the Lab section. A module page links to its module Lab and quizzes and hosts no Lab; every lesson has Read, Lab and Quiz pages joined by `LessonSwitch`.

## Icons and punctuation (notice for all AI agents)

- Never use the lucide `Sparkles` icon (the AI-sparkle glyph), or any similar sparkle/stars/magic-wand SVG, anywhere in the UI, content or docs. It reads as generic AI decoration. Pick the icon that names the thing: `Rocket` for new features, `Zap` for XP, `Target` for challenges, `Layers` for tiers or flashcards, `GraduationCap` for beginner level, `Search` for lookups, and so on.
- Never write an em dash (U+2014, including its JSON escape) in code, UI copy, content, comments or docs. Use a comma, colon, period or parentheses. Use `-` for an empty table or placeholder cell.

## Library documentation (Context7)

- Before writing or changing code that calls a library, framework, SDK, CLI or platform API (Next, React, zod, drizzle, OpenNext, Wrangler and Workers bindings, Tailwind, radix-ui, lucide, Vitest, Playwright, Pyodide, CodeMirror and any new dependency), query Context7 for that library: resolve the library id, then query the docs with the version pinned in package.json or the lockfile. Do this even when the API looks familiar; training data trails the pinned releases.
- Use the documented current API, not a deprecated or legacy form. When Context7 and the installed package docs disagree (for Next, `node_modules/next/dist/docs/`), the installed docs win, and the invariants in this file win over both.
- If Context7 is unavailable, say so in the session, fall back to the installed package docs and types, and never guess an API.
- Pure refactors, content, copy, SQL migrations and tests that touch no library API do not need a lookup.
- Include this rule in every subagent prompt that writes code.

## Branches

- Never commit to main. Work on a branch and merge through a PR with green CI; the e2e job runs only on PRs. script/git-hooks/pre-commit enforces this locally (install once per clone: `cp script/git-hooks/pre-commit .git/hooks/pre-commit`). Do not bypass it with --no-verify.

## Agent task list

- Before starting any work, an agent or AI first writes the list of tasks it will do, in a relevant .md (for example the MVP checklist, the session handoff or docs/AGENT_LOG.md), and updates that list after each task it finishes. Add newly found tasks as they appear.
- Include this rule in every subagent prompt.

## The guide

- `/guide` is the user documentation: every feature, who can use it, where it is and how, step by step. Its entries live in `src/lib/guide/entries.ts`.
- A change that adds or changes a page, a feature, a menu link, a limit or a button's name updates the matching entry in the same change. `tests/guide-coverage.test.ts` fails while a page route under `src/app` or a header, menu or profile link has no entry.
- Write entries in plain words for school students, one action per step, with no em dashes. Server-enforced numbers arrive through `src/lib/guide/limits.ts`; do not type them by hand.

## Agent change log

- Every agent session that changes files appends one entry to docs/AGENT_LOG.md in the same change, newest first, using its template.
- Executed results go to docs/TESTING_EVIDENCE.md only. The log entry links them and never restates them.
- Do not edit the auto-generated Next.js block at the top of this file; `next dev` rewrites it.

## Release and verification

Run pnpm typecheck, pnpm lint --max-warnings=0, pnpm test, pnpm test:security, pnpm test:integration, pnpm test:coverage:check, pnpm docs:validate and pnpm verify. Run pnpm test:runner:assets for native ASSETS/Node-loader verification and pnpm test:runner:input for the actual emitted runtime in Node worker threads with JSPI. Node execution is not a browser integration result. Run pnpm test:a11y and pnpm test:runner against their configured browser fixtures, then pnpm build:cf, pnpm verify:bundle, pnpm analyze:bundle and pnpm test:worker. Use pnpm benchmark:database for reproducible local SQL measurements. Inspect actual headers and keep tests/builds that share outputs sequential.

V8 coverage covers production behavior in lib, db, actions, API handlers and jobs, with schema declarations excluded. Minimums are 70% lines/functions/statements, 60% branches and 95% for all password-module metrics. Do not exclude uncovered behavior or auto-update thresholds to pass. UI/a11y/browser, hosted replication/load and native Worker execution are separate evidence; see docs/COVERAGE_POLICY.md.

Run pnpm audit:deps, pnpm sbom:generate and pnpm scan:secrets with the pinned tools. CI also scans full available Git history. Preserve production/build dependency inventories and vendored asset license/hash manifests. Missing registries, validators or scanners fail closed; do not claim a clean current scan from an old report. OpenAPI paths must match real handlers; Next Server Actions belong in the vendor-extension catalog, not fabricated REST URLs.

Record only executed results in docs/TESTING_EVIDENCE.md and docs/PERFORMANCE_IMPROVEMENTS.md. Hosted mixed-load acceptance, alert delivery, regional read routing, backup/rollback rehearsal, provider rotation, mobile memory and assistive-technology checks remain operator gates until measured. Never claim 10,000-learner readiness from unit coverage or a local benchmark.

Create source packages only with pnpm release, then inspect the actual ZIP. Never package databases/WALs, localenv, uploads, logs, node_modules, private source maps or build state. Keep complete changed files and migration/API documentation in the source release. Record the ZIP SHA-256, dependency inventory, exact test evidence and complete-file manifest. Use Wrangler secret storage; no production secrets in examples/config.
