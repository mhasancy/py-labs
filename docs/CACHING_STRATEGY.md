# Response caching

Audit references: original audit §5 response-header verification, §7 public content versus personalized layout, and §10 file-revocation/privacy requirements. The source audit is Markdown and has section identifiers, not fixed page numbers.

## Policies

| Response | Browser/shared-cache policy | Data boundary |
| --- | --- | --- |
| Fingerprinted `/_next/static/*` | Public, one year, immutable | Build-produced public JS/CSS/fonts; CORS `*` |
| Dashboard, account, learning HTML and other personalized pages | Private, no-store | Per-request session state and CSP nonce |
| User files, shares, health detail, auth and ordinary APIs | Private/no-store | Fresh authorization and revocation checks |
| `/sw.js` (offline reading) | `no-cache`, static asset | Its Cache Storage holds only the cookie-less guest copy of lesson Read pages a learner opened and the `/_next/static/*` files they use; see [OFFLINE_READING.md](OFFLINE_READING.md) |

Authenticated dashboard HTML deliberately remains no-store. A five-minute browser cache would reuse a response after logout or revocation and reuse nonce-bearing HTML. The requested P2 example allowing dashboard caching conflicts with the P0/P1 trust boundary. Database summaries and streaming sections improve this route without caching its authenticated response.

The shared cookie-reading root layout remains dynamic. This release does not enable public HTML caching or claim that Next request memoization is a cross-region cache.

## Removed public curriculum API

`/api/curriculum/latest` and `/api/curriculum/{version}` were removed on 2026-12-13, with their cache helpers (`cache-strategy.ts`, `public-curriculum.ts`, `cache-invalidation.ts`) and the `cache:purge:curriculum` command. No page, script or outside client called them. Public lesson pages for signed-out visitors are cached by the Worker instead; see [PUBLIC_PAGE_CACHING.md](PUBLIC_PAGE_CACHING.md).

## Verification

`tests/security/headers.test.ts` and `script/smoke-worker.mjs` verify the compiled Worker's no-store defaults and native static asset headers. Hosted acceptance must additionally record response headers from more than one Cloudflare location; a unit test is not a measured production hit rate.
