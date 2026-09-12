import { AsyncLocalStorage } from "node:async_hooks";

type Scalar = string | number | boolean | null;
export type LogContext = { requestId: string; route: string; method: string };
export type LogLevel = "info" | "warn" | "error";
const key = Symbol.for("pylabs.logging-context.v1");
const containers = globalThis as typeof globalThis & { [key]?: AsyncLocalStorage<LogContext> };
const context = containers[key] ??= new AsyncLocalStorage<LogContext>();
const safeFields = new Set(["requestId", "status", "durationMs", "count", "cleaned", "failed", "pending", "expired", "component", "code", "release", "digest", "route", "routeType", "method", "rowsRead", "rowsWritten", "servedByPrimary", "servedByRegion"]);

/** Drop unknown fields entirely; redacting known secrets is insufficient. */
export function redactSensitiveData(fields: Record<string, unknown>): Record<string, Scalar> {
  const result: Record<string, Scalar> = {};
  for (const [name, value] of Object.entries(fields)) {
    if (!safeFields.has(name)) continue;
    if (value === null || typeof value === "boolean") result[name] = value;
    else if (typeof value === "number" && Number.isFinite(value)) result[name] = value;
    else if (typeof value === "string") {
      // Log dimensions are codes/templates, not arbitrary text or URLs. Query
      // values, emails, bearer strings, stack traces and paths never belong here.
      if (/[@?&#=\r\n]|https?:|bearer\s/i.test(value)) continue;
      result[name] = value.slice(0, 128);
    }
  }
  return result;
}

export function generateRequestId(): string { return crypto.randomUUID(); }
export function extractRequestContext(request: Request, route: string): LogContext {
  // Never echo caller-controlled correlation headers into trusted logs.
  return { requestId: generateRequestId(), route, method: request.method.toUpperCase() };
}
export function currentLogContext(): LogContext | undefined { return context.getStore(); }
export async function runWithLogContext<T>(value: LogContext, operation: () => Promise<T>): Promise<T> {
  return await context.run(value, operation);
}
export function createLogger(fields: Partial<LogContext> = {}) {
  const write = (level: LogLevel, event: string, values: Record<string, unknown> = {}) => {
    const safeEvent = /^[a-zA-Z0-9_.-]{1,80}$/.test(event) ? event : "application.event";
    // Values cannot override the trusted request correlation or route template.
    console[level](JSON.stringify({ event: safeEvent, ...redactSensitiveData(values), ...redactSensitiveData({ ...context.getStore(), ...fields }) }));
  };
  return {
    info: (event: string, values?: Record<string, unknown>) => write("info", event, values),
    warn: (event: string, values?: Record<string, unknown>) => write("warn", event, values),
    error: (event: string, values?: Record<string, unknown>) => write("error", event, values),
  };
}
