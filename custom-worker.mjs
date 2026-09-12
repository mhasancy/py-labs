// OpenNext's documented custom entrypoint preserves fetch and adds real Cron handling.
import handler from "./.open-next/worker.js";
import { runInDatabaseRequest } from "./src/lib/database-request-context.ts";
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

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
    syncProcessEnv(env);
    // Cheap public liveness/catalog can respond without D1. Data operations
    // still fail closed in the driver if the production binding is missing.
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
