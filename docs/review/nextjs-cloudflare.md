# OpenNext on Cloudflare review: adapter pin, Edge middleware, caching, build output

Scope: `@opennextjs/cloudflare` pin and patch, `src/middleware.ts`, `next.config.ts`, `open-next.config.ts`, `custom-worker.mjs`, `public/_headers`, and the existing `.open-next/` build output. Report only; nothing was edited, nothing was rebuilt or deployed.
Date: 2026-10-05. The skill's default advice is vinext for new projects; this is an existing OpenNext setup, so it is reviewed as is and no migration is proposed.
Companion: [cloudflare-workers.md](cloudflare-workers.md) (wrangler config, secrets, bindings), [performance.md](performance.md) (bundle numbers).

## Task list (agent rule)

- [x] Read adapter version, peer ranges, overrides and patch
- [x] Read `src/middleware.ts` and the adapter's Node-middleware handling
- [x] Read caching surface: `next.config.ts` headers, `_headers`, prerender manifest, OpenNext cache config
- [x] Inspect the existing `.open-next/` output (sizes, structure, dates)
- [x] Write this report and the `docs/AGENT_LOG.md` entry
- [ ] Owner: rebuild and re-measure before acting on size items

## Summary

The setup is coherent and the AGENTS.md instruction to keep Edge middleware is **correct and still necessary**. Findings are low to medium: a stale decision-log version, a Windows-only patch on a production build path, an unverified compressed-size margin, and a middleware-wide `no-store` whose interaction with route headers I could not confirm without a build.

| # | Sev | Area | Finding |
|---|---|---|---|
| 1 | Medium | Build reproducibility | Required patch runs only on `win32`; production deploys build locally on the developer's machine |
| 2 | Medium | Worker size | Server handler is 24.3 MB raw / 5.46 MB gzip; plan cap on compressed size not verified |
| 3 | Low | Adapter pin | `1.20.6` pinned; `1.20.8` is current on npm; decision log still says `1.20.5` |
| 4 | Low | Middleware | Deprecated `middleware.ts` name in Next 16; Edge is the supported adapter path |
| 5 | Low | Middleware | Sets `Cache-Control: private, no-store` on every matched response, including over route-set headers (unverified) |
| 6 | Low | Middleware | Runtime vars reach Edge middleware only through `custom-worker.mjs` `syncProcessEnv` |
| 7 | Info | Caching | No incremental/tag cache; 4 prerendered routes, everything else dynamic; consistent with the design |
| 8 | Info | Build output | Existing `.open-next/` is from 3 Oct 18:02, older than the dirty tree |

## 1. Windows-only patch in the production build path (Medium)

`patches/@opennextjs__cloudflare@1.20.6.patch` (wired in `pnpm-workspace.yaml:30`) adds a `process.platform === "win32"` block to the adapter's `build.js` that replaces pnpm symlinks with junctions under `server-functions/default/node_modules`. On Linux/macOS (CI) the block is skipped, so CI builds an unpatched adapter while a Windows developer builds a patched one.
`script/deploy.mjs` runs `build:cf` then `opennextjs-cloudflare deploy` locally, so production is whatever the developer's Windows build produced. That is not wrong, but the artifact depends on host OS; there is no check that a Linux build and a Windows build produce an equivalent bundle.
Action: either build/deploy from CI (Linux) so the patch is irrelevant, or record that deploys must come from Windows. Either way, the patch is keyed to the exact version, so any adapter bump needs `pnpm patch` redone (finding 3).

## 2. Worker size against the plan cap (Medium)

Measured on the existing output: `.open-next/server-functions/default/handler.mjs` is 24,347,731 B raw and 5,456,722 B under `gzip` (my measurement); the whole `.open-next` directory is 77 MB. [performance.md](performance.md) measured the deployable `custom-worker.js` at 5.9 MB gzipped and notes the plan limit was not verified.
Cloudflare publishes a compressed-size cap per plan, and the repo's own comment (`custom-worker.mjs:19`) mentions the free-plan CPU limit. If the account is on the free plan, a 5.5 MB compressed Worker can fail to deploy; if paid, there is margin. I did not check the plan or current limits. The curriculum (`src/content/bundle.json`, 3.7 MB, bundled twice per performance.md) is the largest single contributor.
Action: confirm the account plan and the current cap, and run `pnpm analyze:bundle` after a fresh build.

## 3. Adapter pin and docs drift (Low)

- `package.json`: `@opennextjs/cloudflare` `1.20.6` (exact), `next` `16.3.6`, `wrangler` `4.143.1`; `@opennextjs/aws` resolves to `4.1.4`. All pinned exactly, which matches AGENTS.md.
- The installed adapter's peer range is `next >=15.5.24 <16 || >=16.3.3`; `16.3.6` satisfies it.
- `npm view` reports `1.20.8` as latest. Two patch releases behind is not a defect, but the patch file name and `pnpm-workspace.yaml` entry both encode `1.20.6`.
- `docs/decision-log.md` D-03 says "Adopt `@opennextjs/cloudflare@1.20.5`" and "peers `next >=16.3.3`", which no longer matches the pin or the peer range. `open-next.config.ts` tells readers to log changes there, so the log is the place a reader would look.
Action: update D-03 (or add D-04) for the real pin; when bumping, redo the patch and read the adapter changelog for Next 16.x notes. I did not read the 1.20.7/1.20.8 release notes.

## 4. Edge middleware, and why to keep it (Low)

The comment in `src/middleware.ts:1-2` is accurate. The installed adapter's `build.js` calls `useNodeMiddleware(options)` and, when true, logs: "Node.js middleware support is experimental in cloudflare, and not officially maintained by OpenNext maintainers." `bundle-node-middleware.js` says the same about `proxy.ts` / `middleware.ts` with the `nodejs` runtime. The existing build output confirms the Edge path is used: `.next/server/middleware-manifest.json` lists `server/edge/chunks/*`, and `.open-next/middleware/handler.mjs` (400 KB) is imported by the generated `worker.js`. No `src/proxy.ts` exists, consistent with AGENTS.md.
Caveat: Next 16 renamed Middleware to Proxy (`node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`) and the `middleware.ts` file name is the deprecated convention. I did not run a build to see whether `next build` prints a deprecation warning, and I did not find a removal date in the installed docs. Keep the file, but re-check on each Next minor bump; the day Edge `middleware.ts` is removed this becomes a forced migration to the experimental Node path or to a different adapter.
The code itself is Web-API-only (`crypto.getRandomValues`, `btoa`, `Headers`), uses a fresh 24-byte nonce per request, overwrites client-supplied `x-nonce` / `x-request-id`, and issues a 308 for alias hosts first. The matcher skips `_next/static`, `_next/image`, `api/curriculum/` and icon files, so the public curriculum path never pays for a nonce.

## 5. Middleware-wide `no-store` (Low)

`middleware.ts:30` sets `Cache-Control: private, no-store` on every matched response, and `next.config.ts` adds `private, no-store, max-age=0` to everything except `api/curriculum/` and `_next/static/`. Two overlapping sources of the same header is redundant, and I could not confirm without a built request which one wins when a route handler sets its own `Cache-Control` (file download routes are described as `private,no-store` by AGENTS.md, so both agree there). The risk is not leakage: both values are the safe direction. The risk is a future route that intends to be publicly cacheable being silently overridden. Also noted: the 308 alias redirect (`NextResponse.redirect`, line 10) carries no cache header, and a permanent redirect is cached by browsers; acceptable, but it is sticky if the alias is ever repurposed.

## 6. Runtime vars in Edge middleware (Low)

Middleware reads `process.env.ALIAS_HOSTS`, `PUBLIC_EMBED_ORIGINS`, `CF_WEB_ANALYTICS_TOKEN`, `NEXT_PUBLIC_PYTHON_RUNNER_URL`, `ALLOW_LOCAL_DATABASE` and `NEXT_PUBLIC_APP_URL`. In Workers these exist at runtime only because `custom-worker.mjs` runs `syncProcessEnv(env)` before delegating (`:32`); the generated `worker.js` alone would not do that. If the entry point is ever replaced by the stock `.open-next/worker.js` (for instance via `opennextjs-cloudflare deploy` defaults), alias redirects, embed origins and the CSP runner origin silently stop working while the app still boots. `wrangler.jsonc` `main` points at `custom-worker.mjs`, so this holds today; a test that exercises middleware with env supplied only through the Worker entry would pin it. `test:worker` covers the built Worker, but I did not check that it asserts this.

## 7. Caching (Info)

- `open-next.config.ts` is `defineCloudflareConfig({})`: no incremental cache, queue or tag cache override. The comment says no ISR is used. The prerender manifest agrees: 4 static routes (`icon.svg`, `robots.txt`, `sitemap.xml`, `_global-error`), 0 dynamic routes, 4 files in `.open-next/cache/`.
- `robots.txt` is cached by hand in `custom-worker.mjs` with `caches.default`; that works only on routed custom domains (see [cloudflare-workers.md](cloudflare-workers.md) item 10).
- Static assets: `_next/static/*` is `public, max-age=31536000, immutable` with `Access-Control-Allow-Origin: *`. In production this comes from `public/_headers` (served by the ASSETS binding), not from `next.config.ts` `headers()`; the `next.config` entry is gated on `NODE_ENV === "production"` and the two stay in sync today. Two sources for one header is a drift risk; the `_headers` copy also carries `Cross-Origin-Resource-Policy: cross-origin`, which the `next.config` copy lacks.
- `images.unoptimized: true`, so the `_next/image` handler in the generated worker is unused.
- AGENTS.md rule "authenticated HTML stays private/no-store, public caching only for fingerprinted assets and projected curriculum" matches this configuration. I did not fetch live responses to confirm headers (see [web-perf.md](web-perf.md) for live header checks).
- HSTS is `max-age=31536000; includeSubDomains` on the app (no `preload`) and `63072000; includeSubDomains` on the runner. The two differ without a recorded reason.

## 8. Build output (Info)

- `.open-next/` dated 3 Oct 18:02; `worker.js` dated 1 Sep (adapter template). The working tree has uncommitted edits since, so inspect-by-file results describe the 3 Oct build.
- Layout: `assets/`, `cache/`, `cloudflare/`, `cloudflare-templates/`, `dynamodb-provider/`, `middleware/` (400 KB), `server-functions/default/` (`handler.mjs` 24.3 MB, plus `handler.mjs.meta.json` 0.9 MB, `cache.cjs`, `composable-cache.cjs`, `open-next.config.mjs`), `.build/durable-objects/`. `dynamodb-provider` is an OpenNext default directory; no DynamoDB binding is configured.
- The meta file and `.open-next/` are in `.gitignore`; `script/clean-build.mjs` clears prior output, so stale-file mixing is guarded.
- `serverExternalPackages: []` and `verify:bundle` together keep `better-sqlite3` out; as noted in the other report, `verify:bundle` matches file names and two strings only.
- `turbopackFileSystemCacheForBuild: false` makes every build cold, which is deliberate per the config comment and costs build time, not runtime.

## Re-check 2026-10-05 (second request)

Re-confirmed: pins `next 16.3.6`, `@opennextjs/cloudflare 1.20.6`, `wrangler 4.143.1` in `package.json`; `src/middleware.ts` (40 lines, Edge, matcher unchanged); no `src/proxy.ts`; `.open-next/` still the 3 Oct build. Findings 1–8 stand unchanged. No build was run.

## Not verified

- Account plan and current Worker size limits.
- Whether `next build` warns about the `middleware.ts` convention; no build run.
- Which `Cache-Control` wins when middleware and a route both set one.
- Release notes for adapter 1.20.7/1.20.8.
- Live response headers and a fresh build's sizes.
