import type { Instrumentation } from "next";
import { APP_VERSION } from "./lib/version";
import { serverErrorFields } from "./lib/error-reporting";
import { logEvent } from "./lib/observability";

export function register(): void {
  logEvent("runtime.started", { component: "next", release: APP_VERSION });
}
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  logEvent("request.failed", serverErrorFields(error, request, context, APP_VERSION), "error");
  // Edge middleware is instrumented too. Its errors are already captured by
  // Workers logs/traces; only the Node application module may import D1 helpers.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    // Lazy import keeps boot free of database work; error recording cannot throw outward.
    const { recordOperationalEvent } = await import("./lib/operational-metrics");
    await recordOperationalEvent("server_error");
  } catch {
    logEvent("metrics.unavailable", { component: "database" }, "warn");
  }
};
