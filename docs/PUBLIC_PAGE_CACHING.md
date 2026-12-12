# Caching public pages for guests (design note, not built)

Status: waiting on the owner's yes, because it changes the Content Security Policy.

## Why pages start slowly

The live audit (2026-12-12) measured up to 1.6 seconds before the server starts answering a page. Every HTML response is sent with `Cache-Control: private, no-store` (`src/middleware.ts` and `next.config.ts`), and every page is rendered on each request. That is required today: the middleware puts a fresh nonce in the CSP for each response, and Next.js documents that a nonce-based CSP makes every page dynamically rendered, with static generation, ISR and CDN caching off.

So guest HTML cannot simply be stored at Cloudflare: a cached page would hand the same nonce to every visitor, which removes the protection the nonce gives.

## Options

1. **Keep it as is.** Safe; pages stay a little slow on phones.
2. **Hash-based CSP (Next.js experimental `sri`).** Scripts are allowed by build-time hashes instead of a per-request nonce, so public pages (lessons, cheat sheets, reference, quiz pages for guests) could be cached at the edge for a few minutes. Costs: the feature is marked experimental; every inline script (theme start-up, Turnstile, Web Analytics loader) needs a hash or must move to a file; signed-in pages must still bypass the cache, keyed on the session cookie, so no learner ever sees another learner's page.
3. **Speed up the dynamic render instead.** Keep nonces and measure where the 1.6 seconds goes (Worker cold start, D1 reads for the header, content loading) and trim that. Smaller gain, no security change.

## Recommendation

Try option 2 on staging only, behind its own branch, and compare server response times and the CSP report before anything goes live. If staging shows any page served from cache to a signed-in visitor, or any blocked script, fall back to option 3.
