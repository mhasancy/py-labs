import { AsyncLocalStorage } from "node:async_hooks";
import type { D1Binding } from "@/db/client";
import type { DatabaseSession } from "@/db/database-session";

export type DatabaseRequestContext = { binding: D1Binding; session?: DatabaseSession };
// OpenNext bundles the entrypoint separately from route modules. Share only the
// ALS container across those bundles, never a binding, bookmark or user session.
const key = Symbol.for("pylabs.database-request-context.v1");
const containers = globalThis as typeof globalThis & { [key]?: AsyncLocalStorage<DatabaseRequestContext> };
const context = containers[key] ??= new AsyncLocalStorage<DatabaseRequestContext>();

export function currentDatabaseRequest(): DatabaseRequestContext | undefined {
  return context.getStore();
}

/** Starts a fresh request/job scope. An existing nested scope may be reused. */
export async function runInDatabaseRequest<T>(binding: D1Binding, operation: () => Promise<T>): Promise<T> {
  if (context.getStore()?.binding === binding) return await operation();
  return await context.run({ binding }, operation);
}
