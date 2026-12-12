# Response caching and public curriculum

Audit references: original audit §5 response-header verification, §7 public content versus personalized layout, and §10 file-revocation/privacy requirements. The source audit is Markdown and has section identifiers, not fixed page numbers.

## Policies

| Response | Browser/shared-cache policy | Data boundary |
| --- | --- | --- |
| Fingerprinted `/_next/static/*` | Public, one year, immutable | Build-produced public JS/CSS/fonts; CORS `*` |
| `/api/curriculum/latest` | Public, 60 seconds, stale-while-revalidate 60 seconds | Current catalog version and relative URL only |
| `/api/curriculum/sha256-<64 lowercase hex>` | Public, one year, immutable; HTTP stale-while-revalidate 86,400 seconds | Explicit allowlist of module/lesson IDs, titles, summaries and durations |
| Dashboard, account, learning HTML and other personalized pages | Private, no-store | Per-request session state and CSP nonce |
| User files, shares, health detail, auth and ordinary APIs | Private/no-store | Fresh authorization and revocation checks |
| Invalid or unavailable curriculum requests | Private, no-store; 400, 404 or 503 | Errors must not poison a public cache |
| `/sw.js` (offline reading) | `no-cache`, static asset | Its Cache Storage holds only the cookie-less guest copy of lesson Read pages a learner opened and the `/_next/static/*` files they use; see [OFFLINE_READING.md](OFFLINE_READING.md) |

Authenticated dashboard HTML deliberately remains no-store. A five-minute browser cache would reuse a response after logout or revocation and reuse nonce-bearing HTML. The requested P2 example allowing dashboard caching conflicts with the P0/P1 trust boundary. Database summaries and streaming sections improve this route without caching its authenticated response.

The shared cookie-reading root layout remains dynamic. This release does not enable public HTML caching or claim that Next request memoization is a cross-region cache.

## Catalog protocol

Fetch `/api/curriculum/latest`, then its returned `url`. The version is the SHA-256 of the exact serialized catalog body, prefixed `sha256-`. The catalog includes no question options, answer keys, explanations, exercise solutions, tests, learner progress or identity. `sanitizeCurriculum` constructs each field explicitly; it never removes selected fields from an otherwise unrestricted object.

The version route accepts only the current version. Unknown or retired hashes return 404 with an instruction to fetch `latest`. Query parameters are rejected, preventing arbitrary query-key growth. A matching, quoted `If-None-Match` yields a body-free 304; unsupported weak/list validators receive the complete 200 representation. `latest` can be up to 120 seconds stale while its short cache expires; a client receiving a retired-version 404 should refetch `latest` with cache revalidation.

Neither route reads cookies or accepts a user identity. Both use `withApiContext(..., { publicCache: true })`, which logs correlation internally but attaches no request ID, D1 bookmark or cookie to the cached representation.

`getPublicCurriculum` memoizes one immutable public body/hash per Worker isolate. The versioned route also uses Cloudflare `caches.default` with a fresh GET URL key containing no request headers. Cache API storage is local to a Cloudflare location and provides no promise of cross-region replication. On Node or a cache failure the route still returns the canonical catalog. HTTP stale-while-revalidate is a downstream policy; no background refresh or Cache API stale-serving behavior is assumed. Catalog bytes are immutable, so there is no history/database scan or private invalidation dependency.

## Deployment and invalidation

1. Run content validation and the public-projection tests before building.
2. Deploy the application and fetch `latest`; verify its hash route matches the exact body digest and has no `Set-Cookie`.
3. Changed public metadata produces a new immutable URL. Clients obtain it from the short-lived manifest. Never modify bytes under an existing hash.
4. For an emergency catalog removal, roll out the source correction first, then selectively purge the old hash and `latest` at Cloudflare. An already downloaded browser copy cannot be remotely recalled.

Optional operator configuration (do not expose as `NEXT_PUBLIC_*`): `CLOUDFLARE_CACHE_ZONE_ID` and `CLOUDFLARE_CACHE_PURGE_TOKEN`. Give the token Cache Purge permission for the intended zone only; use an exact HTTPS `NEXT_PUBLIC_APP_URL` with no credentials, path, query or fragment.

```sh
pnpm cache:purge:curriculum sha256-<64-lowercase-hex-characters>
```

The helper purges exactly the selected catalog URL and manifest. It cannot purge arbitrary hosts or the entire zone; it sends a bounded HTTPS POST to the fixed Cloudflare API host, refuses redirects and omits provider bodies/tokens from logs. A failure is raised to the operator; it is never reported as successful. The command is not invoked automatically when importing code or handling learner requests.

Cloudflare documents [single-file purge](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/) and the [purge API](https://developers.cloudflare.com/api/resources/cache/methods/purge/). Keep the default URL cache key for this catalog. If an operator adds custom cache-key headers, the purge procedure must be updated to include those fields.

## Verification

`tests/cache-strategy.test.ts` covers no-store protections, duration bounds, key isolation, cache failures, projection, hashing and selective purge behavior. `tests/curriculum-route.test.ts` exercises actual response status, ETag, body and header contracts. `script/smoke-worker.mjs` verifies the compiled Worker and native static asset headers. Hosted acceptance must additionally record response headers and cache behavior from more than one Cloudflare location; a unit test is not a measured production hit rate.

```sh
pnpm exec vitest run tests/cache-strategy.test.ts tests/curriculum-route.test.ts
pnpm test:worker
```

No database migration is required by this cache layer. Existing P0/P1 response policies remain mandatory.
