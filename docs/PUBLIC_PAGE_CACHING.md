# Caching public pages for guests

Status: a staging-only trial is built on branch `claude/pylabs-guest-cache` (owner said "Try it on staging", 2026-12-12). Production is unchanged: the trial switches itself off unless the app URL is a `workers.dev` host.

## Why pages start slowly

The live audit (2026-12-12) measured up to 1.6 seconds before the server starts answering a page. Every HTML response is sent with `Cache-Control: private, no-store` (`src/middleware.ts` and `next.config.ts`), and every page is rendered on each request. That is required today: the middleware puts a fresh nonce in the CSP for each response, and Next.js documents that a nonce-based CSP makes every page dynamically rendered, with static generation, ISR and CDN caching off.

So guest HTML cannot simply be stored at Cloudflare: a cached page would hand the same nonce to every visitor, which removes the protection the nonce gives.

## Options

1. **Keep it as is.** Safe; pages stay a little slow on phones.
2. **Hash-based CSP (Next.js experimental `sri`).** Scripts are allowed by build-time hashes instead of a per-request nonce, so public pages (lessons, cheat sheets, reference, quiz pages for guests) could be cached at the edge for a few minutes. Costs: the feature is marked experimental; every inline script (theme start-up, Turnstile, Web Analytics loader) needs a hash or must move to a file; signed-in pages must still bypass the cache, keyed on the session cookie, so no learner ever sees another learner's page.
3. **Speed up the dynamic render instead.** Keep nonces and measure where the 1.6 seconds goes (Worker cold start, D1 reads for the header, content loading) and trim that. Smaller gain, no security change.

## Recommendation

Try option 2 on staging only, behind its own branch, and compare server response times and the CSP report before anything goes live. If staging shows any page served from cache to a signed-in visitor, or any blocked script, fall back to option 3.

## The staging trial (built)

The owner chose to try caching on staging. The trial takes a fourth route that keeps the nonce instead of option 2, because option 2 needs an experimental Next feature and a hash for every inline script:

4. **Keep the page, swap the nonce on every hit.** `src/lib/guest-html-cache.ts`, wired in `custom-worker.mjs` before OpenNext runs.
   - **Which requests:** a plain `GET` for an HTML page under `/`, `/about`, `/courses`, `/cheatsheets`, `/reference`, `/guide`, `/privacy`, `/terms`, `/interview-questions`, `/labs`, `/playground` or `/projects`, with no query string, no Next client-navigation header and no cookie except theme, motion pause, text size and Cloudflare's own bot cookies. Any session cookie, or any cookie the cache does not know, means the page renders as today and is never kept.
   - **The key:** the address plus the theme, the motion choice and the text size, the three cookies the layout reads.
   - **What is kept:** only a 200 HTML response that sets no cookie, has a nonce in its CSP and carries that nonce in its body. The request id and cache headers are dropped.
   - **On a hit:** a fresh nonce replaces every copy of the stored one, in the body and in the CSP header, with a new request id and `Cache-Control: private, no-store` for the browser. No two visitors share a nonce.
   - **Where it is kept:** in the Worker's memory, 48 pages at most, each for 5 minutes. The Cloudflare Cache API does nothing on `*.workers.dev`, and memory is emptied by every deploy, so a kept page never points at an older build's scripts. Each Cloudflare location and isolate keeps its own copy, so not every repeat visit is a hit.
   - **The header `x-guest-cache`:** `miss` when the page was rendered and kept, `hit` when it came from memory, absent when the request did not qualify.

### Trying it

1. Check out `claude/pylabs-guest-cache` and deploy staging as usual (`pnpm deploy:cf:staging`).
2. Signed out, open any lesson and reload it, and look at the response headers in the browser's Network tab: the first load says `x-guest-cache: miss`, a reload within 5 minutes usually says `hit`.
3. Compare the "Waiting for server response" time of a `miss` and a `hit`.
4. On a `hit`, open the browser console: no script should be blocked by the CSP, and the theme switch, Run button and search should work.
5. Sign in and reload the same lesson: there should be no `x-guest-cache` header at all.

### Going live

Done with the owner's yes on 2026-12-12, after his staging numbers: first load 263 ms, repeat loads 20 to 60 ms on staging, against 387 ms and 120 to 360 ms on the live site. `guestCacheEnabled` is now on for `https://pylabs.mahadi.net` as well as `*.workers.dev`; local development (http) stays off. Production uses the same memory store as the trial; the Cache API layer was not added, since the measured gain came from memory alone.

To turn it off again, take `pylabs.mahadi.net` out of `PRODUCTION_HOSTS` in `src/lib/guest-html-cache.ts` and deploy.

## The shared tier (built 2026-12-13, branch `claude/pylabs-edge-page-cache`)

Why: production still failed about 5% of requests with Cloudflare's CPU limit error (Error 1102, outcome `exceededCpu`) in the five days to 2026-12-13. The Workers Free plan allows 10 ms of CPU per request; a signed-out page render takes 40 to 300 ms, and signed-out page loads used 95% of the Worker's CPU. Production runs many short-lived isolates in many locations, so the memory store above misses most of the time and the page is rendered again.

What it adds:

- **Shared cache after memory.** On a memory miss the Worker looks in Cloudflare's shared cache (the Workers Cache API, `caches.default`) for the same key before it renders. A page rendered once in a Cloudflare location now serves every isolate there. A shared hit is copied into memory and answered with a fresh nonce, exactly as a memory hit.
- **Keyed on the Worker version.** The shared key holds the id of the running Worker version, from the `CF_VERSION_METADATA` binding (`version_metadata` in `wrangler.jsonc`, a free built-in binding). A deploy changes the id, so a page that points at an older build's scripts is never served. Without the binding the shared tier stays off.
- **Kept 30 minutes** (`GUEST_EDGE_TTL_SECONDS`). The pages are the same for every guest until a deploy; the only data-driven text is the home page's weekly lesson count, which can be up to 30 minutes old for guests.
- **Never sent to a browser as is.** The shared copy lives under `/__guest-page-cache/<version>?k=<key>` on the site's own host, a path the app never serves, and the Worker runs before the cache on this route. Visitors still get `Cache-Control: private, no-store` and their own nonce.
- **More pages.** `/quizzes`, `/flashcards`, `/search`, `/signin` and `/signup` join the list. `/leaderboard` stays out: a board must never outlive a rename, an exclusion or an erasure (AGENTS.md).
- **Allowed query keys.** A query string no longer always means a render. Each path may vary on named keys only (`GUEST_CACHE_QUERY_KEYS`): `kind` under `/labs` and `/quizzes`, `deck` under `/flashcards`, `q` under `/search`, `next` under `/signin` and `/signup`. Any other key (such as `error` or `reason` on the sign-in page, or tracking tags), a repeated key or a value over 120 characters still renders normally. The allowed keys, sorted, are part of the key.
- **The header `x-guest-cache`** gains `edge`: served from the shared cache.

Limits to know:

- The Cache API does nothing on `*.workers.dev`, so staging on `pylabs-staging.mhasancy.workers.dev` runs on memory alone and cannot show the shared tier. Staging still checks the new pages and query keys. The shared tier is only measurable on a custom domain, which today is production.
- The shared cache is per Cloudflare location, so the first guest in each location still pays one render per page per version. A miss can still hit the CPU limit; the gain is that it happens once per page per location instead of once per isolate.

To turn the shared tier off without touching the memory store, remove `version_metadata` from `wrangler.jsonc` (both environments) and deploy.


## Built pages (built 2026-12-13, branch `claude/pylabs-prerender-guest-pages`)

Why: the shared tier still renders each page once per Cloudflare location and version, and on `workers.dev` staging it does nothing, so the first guest in each place can still hit the 10 ms CPU limit. Every public page is the same for every signed-out guest with the default look until the next deploy, so the deploy can render them once instead.

What it adds:

- **A render at deploy time.** `script/prerender-guest-pages.mjs` runs inside `pnpm deploy:cf` (and `deploy:cf:staging`), after `pnpm test:worker` has built the Worker. It starts that Worker in Miniflare on the deploying computer with the target's own settings, an empty database and throwaway secrets, asks for every path in `/sitemap.xml` as a signed-out visitor, and keeps only clean `200` HTML pages that carry their nonce (the same rule as the live store). Each page goes to `.open-next/assets/__guest-prerender/<first 40 hex of sha256(path)>.page.gz`: gzip of one JSON line (`format`, `nonce`, `year`, `headers`) and the HTML. About 450 pages, 12.6 MB gzipped, about 16 seconds. Run it alone with `pnpm prerender:guest production` after a build.
- **A third tier.** On a memory miss the Worker reads the page's file through the `ASSETS` binding, unzips it, swaps in a fresh nonce and answers with `x-guest-cache: build`, then keeps it in memory. Order: memory, built pages, shared cache, render. Reading a static asset costs a fraction of a millisecond of CPU, against 40 to 300 ms for a render.
- **Default look only.** A built page answers only the app's own host (`NEXT_PUBLIC_APP_URL`), no query string, and the default theme, motion and text size. Any other cookie variant, an allowed query key, or `mahadi.net` falls through to the shared cache and render as before.
- **Never served as a file.** `/__guest-prerender/*` runs the Worker first (`run_worker_first` in `wrangler.jsonc`), which answers `404`, so a stored page never reaches a browser without its fresh nonce. `run_worker_first` needs `html_handling: "none"`; `public/` has no HTML files, so nothing else changes.
- **Stale-proof by deploy.** Files are rebuilt from an empty folder on every deploy and ship with that version. A file from another UTC year is ignored, since the footer prints the year; the page renders live until the next deploy.

Limits to know:

- **Home stays live** while `HOME_WEEKLY_COUNT_MIN` is set (production: `500`), because its weekly lesson count reads the database. Clear that setting and the home page is built too. No other built page reads the database: the 2026-12-13 run logged no database query.
- A page whose content should change without a deploy must not be on the sitemap, or must read the database (which skips it). Check this when adding a public page that shows live data.

To turn the built pages off, remove the prerender step from `script/deploy.mjs` and deploy: with no files, every lookup finds nothing and the other tiers work as before.

## Signed-in shell (built 2026-12-13, branch `claude/signed-in-page-shell`)

Why: after the tiers above, signed-out pages cost almost no CPU, but every full page load by a signed-in learner still rendered in full: about 45 to 50 ms of CPU locally for a lesson (110 ms p50 in production logs), the same as an uncached signed-out render. Profiling showed that the learner's own data (header, progress ticks, completion button) is a small part of that cost; the page's text is most of it. A client navigation (`?_rsc`) of the same page costs 7 to 20 ms, because it renders no HTML.

What it adds:

- **Reading pages only.** `SIGNED_IN_SHELL_PREFIXES` in `src/lib/guest-html-cache.ts`: `/courses`, `/reference`, `/cheatsheets`, `/guide`, `/interview-questions`, `/about`, `/privacy`, `/terms`. Home, labs, quizzes, the playground, flashcards, search, sign-in pages and every account page keep rendering in full, because their signed-in content differs more.
- **The signed-out copy, then one refresh.** A plain GET for HTML with a sign-in cookie, and otherwise only the cookies the guest key knows, looks for the stored signed-out copy (memory, built pages, shared cache, never a render). On a hit the Worker answers with a fresh nonce, `x-guest-cache: shell` and a 60-second `pylabs_shell=1` cookie. On a miss it renders the signed-in page in full as before and stores nothing.
- **The browser fills in the learner's parts.** `src/components/signed-in-shell.tsx` (in the root layout) sees the cookie, deletes it and calls `router.refresh()`, which fetches the page's signed-in data as a client navigation and keeps scroll position and anything typed. The middleware renews the sign-in cookie on that request, as on any page request.
- **No Sign in flash.** The layout's first inline script sets `html[data-shell]` when the cookie is there, and `globals.css` hides the header's Sign in and Create ID buttons (`[data-guest-auth]`) until the refresh lands, or 5 seconds at most.
- **No loop.** If a refresh fails, Next loads the page again. After two shell loads of one page within 10 seconds, the browser sets `pylabs_noshell=1` for 60 seconds and reloads once; the Worker does not know that cookie, so it renders that load in full and sets no shell cookie. Without session storage the browser takes the same way out at once.

Limits to know:

- For a moment after the page appears, a signed-in learner sees the signed-out version of progress ticks and the lesson's completion button; they update when the refresh lands.
- A learner whose session expired still gets the shell and one refresh, which then shows the signed-out page with the Sign in buttons.

To turn it off, empty `SIGNED_IN_SHELL_PREFIXES` and deploy.

## Crawlers and query links (built 2026-12-21, branch `agent/eager-fermi-bs1r8k`)

Why: production still had about 1% of requests stopped by the 10 ms CPU limit (422 of 39,041 in the week to 2026-12-21, Workers analytics), every one of them a signed-out `GET`. Workers Logs (10% sample) showed why: 70% of the requests that reached the Worker used more than 10 ms of CPU, the average was about 150 ms, and 97% of that CPU went to requests without a cookie. Cloudflare lets an isolate run over the limit now and then; one that does it again and again gets its requests stopped, so crawler traffic used up the slack and real visitors got Error 1102. The tiers above existed, but three rules kept crawlers out of them:

- **The Accept header.** The store answered only requests whose `Accept` named `text/html`. Search and AI crawlers mostly send `*/*` (Bingbot, AI crawlers) or no Accept at all: 14,320 of 26,050 over-limit requests in the week, 55% of all over-limit CPU, each a full render of a page that was already built.
- **Query links.** Cheat sheets link every row to `/playground?snippet=cs:<module>:<n>`, the Playground links its examples as `?template=`, quiz and Lab hubs link `?kind=` views, flashcards `?deck=`, and every "Sign in" link carries `?next=<the page>`. A built page answered only a path without a query, so each of these was a render (about 39% of the over-limit CPU), and the memory and shared tiers rarely held the same variant twice.
- **Pages outside the sitemap.** Exam pages (noindex, so not in the sitemap), `/signin`, `/signup` and `/contact` were never built.

What changed:

- **Any request that takes HTML** may use the store: an Accept with `text/html` or `*/*`, or none (`acceptsHtml`). One that names other types only (`application/json`, `text/css`) still renders normally. A `HEAD` is answered from a stored page with its headers and no body; a `HEAD` render is never stored. The signed-in shell stays `GET` only.
- **`next` no longer changes the sign-in pages.** `src/components/auth-form.tsx` reads `next` from the address in the browser (`useSyncExternalStore`, empty on the server) and adds the hidden field once the page has hydrated, so `/signin?next=<anything>` and `/signup?next=<anything>` share one stored page (`GUEST_CACHE_IGNORED_QUERY_KEYS`). The pages still read `next` on the server to send a signed-in visitor on, and every server path validates it (`safeInternalDestination`) as before. `next` is still bounded like an allowed key: once, at most 120 characters, and beside no key the page does not allow.
- **`/playground` may vary on `snippet` and `template`**, the two ids it renders from; `fileId` and `link` (a learner's own or shared code) still render live.
- **The deploy builds what built pages link to.** After the sitemap, `script/prerender-guest-pages.mjs` follows the links on each built page, up to two links away, and builds every one the store could answer, filed under the same name the Worker looks up (`prerenderPathForUrl`, shared by both). On 2026-12-21 that was 1,090 pages, 553 of them reached by links (234 quiz `?kind=` views, 231 Playground snippets, 5 templates, 27 exam pages, 22 flashcard decks, 31 Lab views, sign-in, sign-up and one search page), 30.7 MB gzipped against 16.0 MB before; the run takes about 25 seconds. The script now runs with `node --import tsx`, because it imports those rules from `src/lib/guest-html-cache.ts`.
- **`/contact`** joins the public pages; a test now checks that every sitemap page is one.

Measured locally (`pnpm measure:cpu`, results in [TESTING_EVIDENCE.md](TESTING_EVIDENCE.md)): a crawler request for a lesson, a Playground snippet link, a sign-in link with `next`, an exam page, a quiz `?kind=` view or `/contact` used 270 to 460 ms of CPU on a fresh isolate and 33 to 49 ms warm before; now 12 to 36 ms on a fresh isolate (most of it the first garbage collection after the bundle loads) and 1 to 6 ms warm.

Limits to know:

- Until the page has hydrated, the sign-in form has no `next` field. Someone who submits before that (a password manager that submits on its own) lands on the dashboard instead of the page they came from.
- A built Playground page never shows "Made by learners": the deploy renders with an empty database and the list hides itself when its read fails. That was already true of the built `/playground`; the snippet and template pages inherit it. Production has no approved programs today. Once it has, the list needs another way onto the built pages (or the Playground pages should leave the built tier). Since part 3 the list loads in the browser; see "The learners' gallery on built Playground pages" below.
- Every deploy uploads all built pages again, because each holds its own nonce: about 31 MB instead of 16 MB.
- Home stays live while `HOME_WEEKLY_COUNT_MIN` is set (see "Built pages"). On 2026-12-21 the last 7 days held 2 completed lessons against a minimum of 500, so the line is hidden, yet every guest Home visit still renders (333 ms CPU p50 in the logs). Clearing the setting until the count gets close lets the deploy build Home as well; that choice is the owner's.

To undo: revert the commit. Each part can also go alone: `acceptsHtml` back to `text/html` only; `GUEST_CACHE_IGNORED_QUERY_KEYS` emptied with `next={next}` restored on the two pages; `LINK_HOPS = 0` in the prerender script.

## Answers before Next (built 2026-12-21, branch `agent/eager-fermi-bs1r8k-2-edge`)

Why: some requests need no page at all, yet each started Next to get its answer, and on a fresh isolate that start alone is 100 to 450 ms of CPU. In the week to 2026-12-21 that was 1,500 old-address 308s and 1,600 404s over the 10 ms limit (Workers Logs), mostly crawlers re-reading old links and scanners probing `/config.py`, `/key.pem`, `/.well-known/...`, `/uploads` and source maps that are never published.

What changed, all in `custom-worker.mjs` before the guest store and before OpenNext (`src/lib/edge-paths.ts`):

- **Old addresses** (`/lesson/<id>`, `/lab/<id>`, `/quiz/<id>`, `/module/<id>`, `/practice/<id>`, `/cheatsheet/<id>`, `/course/<id>`, `/certificate/<id>`, `/lab/module/<id>`, `/exam/module/<id>`, `/exam/final/<id>`, `/exam/placement/<id>`, `/lab`, `/certificate`) get their 308 from `legacyPagePath`, for GET and HEAD, keeping the query. It reads a 4 KB map of ids the content pipeline now writes (`src/content/routing.json`) instead of the 388 KB bundle, and `tests/edge-paths.test.ts` checks that it answers exactly as the old route handlers do, for every course, module, lesson and merged id and some odd ones. The handlers stay: they answer under `next dev` and whatever the Worker declines (a trailing slash, an empty or malformed segment, `/lab/module`, `/certificate/verify`).
- **Paths no route serves**: when the first segment is none of the app's route folders, metadata files, config redirects or public files (`APP_SEGMENTS`, held equal to those sources by the same test), the Worker answers a plain 404. A browser that asks for HTML still gets the app's own not-found page from Next, so a mistyped address looks as before; in the week to 2026-12-21 that was 170 of the 1,890 404s.
- **A missing build file**: anything under `/_next/static/` that reaches the Worker is not in the static assets, so it gets the plain 404 too.

Measured locally (TESTING_EVIDENCE.md): an old-address 308 went from 120 to 174 ms of CPU on a fresh isolate (9 to 13 ms warm) to 12 to 14 ms (under 5 ms warm); a scanner 404 from 290 to 465 ms (24 to 36 ms warm) to 11 to 15 ms (under 5 ms warm).

Limits to know: a new top-level route folder fails `tests/edge-paths.test.ts` until it is added to `APP_SEGMENTS`. A client that sends no Accept and asks for an unknown path gets plain text where it used to get the HTML not-found page.

To undo: revert the commit; the route handlers answer as before.

## The learners' gallery on built Playground pages (built 2026-12-21, branch `agent/eager-fermi-bs1r8k-3-gallery`)

Why: the deploy renders the built pages with an empty database, so "Made by learners" (`src/app/playground/made-by-learners.tsx`, plan T12) hid itself on every built copy of the Playground, and since part 1 that includes the snippet and template pages. Guests never saw an approved program. Production had none approved on 2026-12-21, so nothing was missing yet.

What changed:

- **The list loads in the browser.** "Made by learners" is now a client island that asks `GET /api/gallery` once the reader scrolls to the end of the page (200 px ahead), and shows nothing while the list is empty or the read fails, as before. Built and live pages are the same, and the Playground's own render no longer reads the database: the prerender logged 237 failed gallery reads before and none after.
- **`GET /api/gallery`** answers `{ items: [{ id, title }] }`: at most 12 approved programs, newest first, link ids and titles only, never names or file details. A failed read answers 503, which is never kept.
- **The Worker keeps a signed-out answer for 5 minutes** (`src/lib/edge-json-cache.ts`): in the isolate's memory, then in the location's shared cache keyed on the Worker version, like the guest page store. The copy's age travels with it, so no answer is older than 5 minutes in all, and a revoked, erased or quarantined program leaves the guests' list within that time. A signed-in request always reaches Next, so an administrator who has just approved a program sees it at once.

Measured locally with one approved program seeded (TESTING_EVIDENCE.md): the guest Playground page stays a built-page answer (4 ms warm); the gallery request costs 4.6 ms warm from the Worker's copy, and 212 ms when it misses on a fresh isolate (a Next start). A signed-in Playground render got lighter, from 55.4 to 39.7 ms warm, because it no longer runs the gallery query and renders the list.

Limits to know:

- Each request that misses the Worker's copy starts Next. In the week to 2026-12-21 production had about 1,370 guest browser loads of `/playground`; only the visitors who scroll to the end ask for the list, and with little traffic per location most of those miss the 5-minute copy. A longer copy was rejected to keep the removal promise the guide makes ("Take it out of the gallery"). If the list costs too much once it is busy, a longer time to live is the setting to change (`EDGE_JSON_TTL_SECONDS`).
- Crawlers do not run scripts, so they no longer see the gallery's links. Those pages (`/p/<id>`) are not indexed anyway.

To undo: revert the commit; the list renders on the server again, and built copies show none.
