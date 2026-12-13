// OpenNext's documented custom entrypoint preserves fetch and adds real Cron handling.
import handler from "./.open-next/worker.js";
import { runInDatabaseRequest } from "./src/lib/database-request-context.ts";
import { isScannerPath } from "./src/lib/scanner-paths.ts";
import { GUEST_PRERENDER_PREFIX, GuestPageStore, assetBuiltTier, guestCacheEnabled, serveGuestPage } from "./src/lib/guest-html-cache.ts";
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

function syncProcessEnv(env) {
  if (!env) return;
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string") {
      process.env[key] = value;
    }
  }
}

// Signed-out visitors' public pages (docs/PUBLIC_PAGE_CACHING.md), served with a fresh CSP
// nonce on every hit: memory, then the pages built at deploy, then Cloudflare's shared cache.
// On for production's host and workers.dev staging; off for local http runs.
const guestPages = new GuestPageStore();

function renderApp(request, env, ctx) {
  // Cheap public liveness/catalog can respond without D1. Data operations
  // still fail closed in the driver if the production binding is missing.
  if (!env.DB) return handler.fetch(request, env, ctx);
  return runInDatabaseRequest(env.DB, async () => await handler.fetch(request, env, ctx));
}

const worker = {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    // Scanner probes never reach Next: a cold Next start alone can exceed the free-plan CPU limit.
    if (isScannerPath(pathname)) return new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } });
    // Built page files carry the nonce they were rendered with; only the Worker reads them, through env.ASSETS.
    if (pathname.startsWith(GUEST_PRERENDER_PREFIX)) return new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } });
    // Fast-path legacy auth aliases and password recovery at the edge before OpenNext loads
    if (pathname === "/login" || pathname === "/sign-in") {
      const dest = new URL("/signin", request.url);
      dest.search = new URL(request.url).search;
      return Response.redirect(dest.toString(), 308);
    }
    if (pathname === "/register") {
      const dest = new URL("/signup", request.url);
      dest.search = new URL(request.url).search;
      return Response.redirect(dest.toString(), 308);
    }
    if (pathname === "/forgot-password" || pathname === "/reset-password") {
      const dest = new URL("/forgot", request.url);
      dest.search = new URL(request.url).search;
      return Response.redirect(dest.toString(), 308);
    }
    // Fast-path favicon.ico so it never triggers full Next SSR on cold instances
    if (pathname === "/favicon.ico" && request.method === "GET") {
      return new Response(null, { status: 204, headers: { "cache-control": "public, max-age=86400" } });
    }
    // robots.txt is identical for everyone; serve it from the edge cache instead of rendering it.
    if (pathname === "/robots.txt" && request.method === "GET" && !request.headers.has("x-robots-internal")) {
      const cached = await caches.default.match(request);
      if (cached) return cached;
      const fresh = await worker.fetch(new Request(request.url, { headers: { "x-robots-internal": "1" } }), env, ctx);
      if (!fresh.ok) return fresh;
      // Public response: only content-type, no request ID, CSP nonce or cookies.
      const response = new Response(fresh.body, { headers: { "content-type": fresh.headers.get("content-type") ?? "text/plain", "cache-control": "public, max-age=3600" } });
      ctx.waitUntil(caches.default.put(request, response.clone()));
      return response;
    }
    syncProcessEnv(env);
    if (guestCacheEnabled(env.NEXT_PUBLIC_APP_URL)) {
      // Shared tier only with a Worker version id to key it on, so a deploy never serves an older build's page.
      const version = env.CF_VERSION_METADATA?.id;
      const shared = version && typeof caches !== "undefined" ? { cache: caches.default, version } : undefined;
      const built = env.ASSETS ? assetBuiltTier(env.ASSETS, env.NEXT_PUBLIC_APP_URL) : undefined;
      return await serveGuestPage(request, guestPages, () => renderApp(request, env, ctx), promise => ctx.waitUntil(promise), Date.now(), shared, built);
    }
    return await renderApp(request, env, ctx);
  },
  async scheduled(controller, env, ctx) {
    syncProcessEnv(env);
    if (!env.CRON_SECRET || env.CRON_SECRET.length < 32) throw new Error("Maintenance secret is missing");
    // Direct handler call, no public network request; OpenNext establishes binding context.
    const response = await worker.fetch(new Request(new URL("/api/internal/maintenance", env.NEXT_PUBLIC_APP_URL), {
      method: "POST",
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    }), env, ctx);
    if (!response.ok) throw new Error(`Maintenance failed (${response.status})`);
    console.info(JSON.stringify({ event: "maintenance.completed", scheduledTime: controller.scheduledTime, status: response.status }));
  },
};
export default worker;
