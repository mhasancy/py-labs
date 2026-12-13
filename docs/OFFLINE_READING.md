# Offline reading of lessons already opened (WI-13 step 2)

Status: design note written before the code, as the improvement guide asks. Approved by the owner on 2026-12-12 ("Go for all and build"). Builds on WI-13 step 1 (the web app manifest, PR #107).

## What a learner gets

A learner opens a lesson's Read page while online. Later, with no connection, the same lesson address opens from the phone and shows the lesson text, code examples, diagrams and pictures. A lesson that was never opened shows a short offline page listing the lessons that can be read on this device.

Nothing else works offline: no Lab, quiz, exam, Playground, Drive, sign-in, progress, notes or XP. Running Python offline is out of scope (see "Python offline" below).

## What is cached

One service worker, `public/sw.js`, registered only from lesson Read pages with scope `/courses/`. It keeps two caches in the browser's Cache Storage:

| Cache | Holds | Limit |
|---|---|---|
| `pylabs-offline-pages-v1` | The guest copy of each lesson Read page the learner opened | 40 lessons, oldest dropped first, 1.5 MB per page |
| `pylabs-offline-assets-v1` | `/_next/static/*` files (JavaScript, CSS, fonts) that saved lessons use | 300 files, files no saved lesson uses dropped first, 2 MB per file |

The guest copy is what matters for privacy. Every PyLabs page is rendered per request and marked `private, no-store`, and a signed-in learner's page carries their name, badges and progress. The service worker never stores the page the learner received. After the page loads, it asks the server for a second copy of the same address with `credentials: "omit"`: no cookies go out, so the server renders the same public page a signed-out visitor sees, with no learner data in it. That copy is the only page that is cached.

Never cached, and never intercepted at all:

- `/api/*`, Server Actions, any request that is not `GET`.
- React Server Component requests (client-side navigation fetches with the `RSC` header). They are not navigations, so the service worker lets them pass.
- Any page outside `/courses/`, and any page under `/courses/` that is not a lesson Read page (`/courses/{course}/{module}/{lesson}`).
- Responses that are not a plain `200` same-origin HTML page (redirects, errors, sign-in pages).
- Files on other origins, including the Python runner and its Pyodide assets.

## How much space

A lesson's public data is 4 to 28 KB of JSON (60 lessons, 1.5 MB in all in `src/content/lessons-public`). The rendered HTML page is larger because it carries the React payload, so a lesson is estimated at 100 to 300 KB. Forty lessons come to roughly 4 to 12 MB, and the shared static files to about 2 to 5 MB per build. The real page size has to be measured on staging before release; the per-page and per-file limits keep a surprise from filling a phone.

Browsers can evict Cache Storage under storage pressure. The learner then sees the offline page instead of the lesson, which is the same as never having opened it.

## Cost on the free plan

- `/sw.js` is a static file in `public/`. Workers static assets serve it before the Worker runs, so it uses no Worker CPU and no D1 reads.
- Each saved lesson costs one extra guest request for a lesson page. The request asks for `text/html`, so the Worker can answer it from its guest page cache; it renders the lesson again only when no cached copy is at hand. A lesson is saved again at most once a day per device, and at most 10 saves a minute run in one service worker. Lesson pages for guests read no learner data, so a guest render reads nothing from D1.
- Online navigations go to the network first and use navigation preload, so the service worker does not slow page loads or change what the server sends.
- The scanner list (`src/lib/scanner-paths.ts`) no longer blocks `/sw.js`. `/service-worker.js` and `/ngsw.json` stay blocked, since PyLabs serves neither. `tests/scanner-paths.test.ts` and `tests/free-plan-cpu.test.ts` cover both.

## How updates reach learners

- Lesson pages: every time a learner opens a saved lesson online, the network page is shown as usual. If the saved copy is older than a day, a fresh guest copy replaces it, together with the static files the new copy uses. So a lesson read offline is at most as old as the learner's last online visit plus one day.
- Static files: their names carry a content hash, so a new build never overwrites an old file. Old files stay while a saved lesson still uses them and are dropped once the cache is over its limit.
- The service worker itself: `/sw.js` is served with `Cache-Control: no-cache`, so browsers check it on each visit to a lesson page. A changed file installs, takes over at once, and deletes caches from older versions (their names end in a version number).
- Removing the feature: ship a `sw.js` that deletes its caches and unregisters itself, then remove the registration. Deleting the file alone leaves installed copies running until the browser drops them.

## Security and privacy notes

- The app's Content Security Policy changes from `worker-src 'none'` to `worker-src {app origin}/sw.js`. That allows this one script and nothing else, so learner Python still cannot start a Worker in the app origin. The origin comes from the request's Host header when it is a plain host and port (`pageOrigin` in `src/lib/security-headers.ts`), because NextURL renames a loopback host such as 127.0.0.1 to localhost and the browser would then refuse the registration. The runner origin keeps its own `worker-src 'none'`.
- `/sw.js` carries its own policy from `public/_headers`: `default-src 'self'`.
- A saved page keeps the headers it was served with, including its Content Security Policy and the matching nonce in its HTML. Offline, the browser replays that exact response; no new response is made with a reused nonce, and the page holds no learner input.
- The cached copies hold only pages any visitor can fetch, but the list of saved lessons does show which lessons were opened on this device, much like browser history. It is cleared with the site's data in browser settings. The privacy page gets a line saying so (draft, for the owner to review).
- The service worker accepts one message from its own pages, `{ type: "save-lesson", path }`, checks `path` against the lesson address pattern, and builds the request from its own origin. It cannot be asked to fetch anything else.

## Python offline

Out of scope. The pinned Pyodide runtime is about 13.5 MB (`runner/pyodide-manifest.json`: 9.6 MB WebAssembly, 2.5 MB standard library, 1.2 MB loader and the lock file), served from the separate runner origin. This service worker cannot cache another origin's files, and the runner would need its own service worker and its own review of the isolation rules in `AGENTS.md`. On phones with little storage that is too large for the free plan's goal of a light site. Offline pages say that running code needs a connection.

## Checks before release

- Staging, Android Chrome: open two lessons online, turn on flight mode, open both again (they show), open a third (the offline page lists the two).
- Staging: confirm `/sw.js` comes from static assets with `Cache-Control: no-cache` and its own policy, and that lesson pages carry `worker-src https://{host}/sw.js`.
- Measure a saved lesson's real size in DevTools (Application, Cache Storage).
- Signed in, check that the saved copy has no learner name, badge or progress in it.
