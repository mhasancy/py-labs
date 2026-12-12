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
