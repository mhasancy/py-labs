// OpenNext's documented custom entrypoint preserves fetch and adds real Cron handling.
import handler from "./.open-next/worker.js";
import { runInDatabaseRequest } from "./src/lib/database-request-context.ts";
import { isScannerPath } from "./src/lib/scanner-paths.ts";
import { legacyAuthRedirect } from "./src/lib/legacy-auth-paths.ts";
import { isAppPath, isMissingStaticFile, legacyPagePath } from "./src/lib/edge-paths.ts";
import { EDGE_JSON_PATHS, EdgeJsonStore, serveEdgeJson } from "./src/lib/edge-json-cache.ts";
import { GUEST_PRERENDER_PREFIX, GuestPageStore, assetBuiltTier, guestCacheEnabled, serveGuestPage } from "./src/lib/guest-html-cache.ts";
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

// The env object is the same for every request in an isolate, so copy its strings once (CPU limit work, 2026-12-13).
const syncedEnvs = new WeakSet();
function syncProcessEnv(env) {
  if (!env || syncedEnvs.has(env)) return;
  syncedEnvs.add(env);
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
// Public JSON such as the Playground's gallery list, kept for signed-out visitors (src/lib/edge-json-cache.ts).
const edgeJson = new EdgeJsonStore();

function renderApp(request, env, ctx) {
  // Cheap public liveness/catalog can respond without D1. Data operations
  // still fail closed in the driver if the production binding is missing.
  if (!env.DB) return handler.fetch(request, env, ctx);
  return runInDatabaseRequest(env.DB, async () => await handler.fetch(request, env, ctx));
}

const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } });

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    // Scanner probes never reach Next: a cold Next start alone can exceed the free-plan CPU limit.
    if (isScannerPath(pathname)) return notFound();
    // Built page files carry the nonce they were rendered with; only the Worker reads them, through env.ASSETS.
    if (pathname.startsWith(GUEST_PRERENDER_PREFIX)) return notFound();
    // Legacy auth aliases and password recovery answer at the edge before OpenNext loads.
    const legacy = legacyAuthRedirect(url);
    if (legacy) return Response.redirect(legacy.toString(), 308);
    // Fast-path favicon.ico so it never triggers full Next SSR on cold instances
    if (pathname === "/favicon.ico" && request.method === "GET") {
      return new Response(null, { status: 204, headers: { "cache-control": "public, max-age=86400" } });
    }
    // Answers that need no render, before OpenNext loads (src/lib/edge-paths.ts, CPU limit work 2026-12-21):
    // a build file the static assets do not have, an old address that only redirects,
    // and a path no route serves. A browser asking for HTML still gets the app's own not-found page.
    if (isMissingStaticFile(pathname)) return notFound();
    const moved = request.method === "GET" || request.method === "HEAD" ? legacyPagePath(pathname) : null;
    if (moved) return new Response(null, { status: 308, headers: { location: `${moved}${url.search}`, "cache-control": "private, no-store" } });
    if (!isAppPath(pathname) && !(request.headers.get("accept") ?? "").includes("text/html")) return notFound();
    syncProcessEnv(env);
    if (guestCacheEnabled(env.NEXT_PUBLIC_APP_URL)) {
      // Shared tier only with a Worker version id to key it on, so a deploy never serves an older build's page.
      const version = env.CF_VERSION_METADATA?.id;
      const shared = version && typeof caches !== "undefined" ? { cache: caches.default, version } : undefined;
      if (EDGE_JSON_PATHS.has(pathname)) return await serveEdgeJson(request, edgeJson, () => renderApp(request, env, ctx), promise => ctx.waitUntil(promise), Date.now(), shared);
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
