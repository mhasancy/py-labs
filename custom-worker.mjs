// OpenNext's documented custom entrypoint preserves fetch and adds real Cron handling.
import { runInDatabaseRequest } from "./src/lib/database-request-context.ts";
import { isScannerPath } from "./src/lib/scanner-paths.ts";
// The ~24 MB OpenNext bundle is imported lazily so scanner probes and cached robots.txt never pay its
// isolate-startup CPU. A static import or `export ... from` would evaluate it before fetch() runs.
// DOQueueHandler/DOShardedTagCache/BucketCachePurge are deliberately not re-exported: wrangler.jsonc
// binds no Durable Object, queue or tag cache (see open-next.config.ts), so nothing references them.
let handlerPromise;
function loadHandler() {
  handlerPromise ??= import("./.open-next/worker.js").then((module) => module.default).catch((error) => {
    handlerPromise = undefined;
    throw error;
  });
  return handlerPromise;
}

function syncProcessEnv(env) {
  if (!env) return;
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string") {
      process.env[key] = value;
    }
  }
}

const worker = {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    // Scanner probes never reach Next: a cold Next start alone can exceed the free-plan CPU limit.
    if (isScannerPath(pathname)) return new Response("Not found", { status: 404, headers: { "cache-control": "private, no-store" } });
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
    // Cheap public liveness/catalog can respond without D1. Data operations
    // still fail closed in the driver if the production binding is missing.
    const handler = await loadHandler();
    if (!env.DB) return await handler.fetch(request, env, ctx);
    return await runInDatabaseRequest(env.DB, async () => await handler.fetch(request, env, ctx));
  },
  async scheduled(controller, env, ctx) {
    syncProcessEnv(env);
    if (!env.CRON_SECRET || env.CRON_SECRET.length < 32) throw new Error("Maintenance secret is missing");
    // Direct handler call, no public network request; OpenNext establishes binding context.
    const response = await worker.fetch(new Request(new URL("/api/internal/maintenance", env.NEXT_PUBLIC_APP_URL), {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.CRON_SECRET}`,
        "x-maintenance-schedule": controller.cron === "0 0 * * *" ? "daily" : "hourly",
      },
    }), env, ctx);
    if (!response.ok) throw new Error(`Maintenance failed (${response.status})`);
    console.info(JSON.stringify({ event: "maintenance.completed", scheduledTime: controller.scheduledTime, status: response.status }));
  },
};
export default worker;
