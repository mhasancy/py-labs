/**
 * Database access, resolved per request from whichever driver is available.
 *
 * Two runtimes have to be supported by one query layer:
 *
 *   * Cloudflare Workers (production). The only database reachable from
 *     `workerd` is the D1 binding on `env.DB`. `better-sqlite3` is a native
 *     Node addon and cannot load there at all, so it must not be reachable from
 *     any module the Worker bundle pulls in — not even behind a runtime `if`,
 *     because a static `import` is resolved at bundle time regardless of
 *     whether the branch runs.
 *
 *   * Node (local `next dev`, Vitest, seeding, data import). No D1 binding
 *     exists, so the file-backed SQLite database is used.
 *
 * The previous version of this file opened `new Database(file)` at *module
 * scope* and ran the whole schema DDL as an import side effect. Importing
 * anything from the data layer therefore required a working native addon and a
 * writable filesystem, which is precisely why the Workers deployment could not
 * work. Boot-time DDL has been removed entirely (migrations/ now owns the
 * schema) and the connection is created lazily on first use.
 *
 * What makes a single query layer possible: Drizzle's better-sqlite3 query
 * builders are thenable, so `await db.select()...` is valid on both drivers even
 * though one resolves synchronously. `src/lib/queries.ts` therefore awaits
 * every call and runs unchanged on D1 and on local SQLite. The two places where
 * the drivers genuinely differ — write metadata (`changes` / `meta.changes`) and
 * multi-statement atomicity (`batch()` vs a real transaction) — are normalised
 * by `rowsWritten()` and `runAtomic()` below, and nowhere else.
 */
import "server-only";
import { currentDatabaseRequest, runInDatabaseRequest } from "@/lib/database-request-context";
import { DatabaseSession, createDatabaseSession } from "./database-session";
export { DatabaseSession, createDatabaseSession } from "./database-session";
export { runInDatabaseRequest } from "@/lib/database-request-context";
import { drizzle as drizzleD1 } from "drizzle-orm/d1";
import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import * as schema from "./schema";
import { logEvent } from "@/lib/observability";
import type { D1Binding } from "./d1-types";
export type { D1Binding } from "./d1-types";

export { schema };

/** Drizzle database handle, in the async shape shared by both drivers. */
type DrizzleD1 = ReturnType<typeof drizzleD1<typeof schema>>;

/**
 * The subset of the Drizzle surface `src/lib/queries.ts` is allowed to use.
 * Deliberately narrow: it is the contract both drivers satisfy. Anything absent
 * here (`better-sqlite3`'s `.pragma()`, D1's `.withSession()`) is driver
 * specific and must not leak into query code.
 */
export type Db = DrizzleD1;

/** No SQL text, bind values, identifiers or exception messages enter telemetry. */
async function measuredD1<T>(operation: () => Promise<T>, count = 1): Promise<T> {
  const started = performance.now();
  try {
    const result = await operation();
    const durationMs = Math.round((performance.now() - started) * 100) / 100;
    const configured = Number(process.env.DB_LOG_SAMPLE_RATE ?? "0.05");
    const sampleRate = Number.isFinite(configured) ? Math.min(1, Math.max(0, configured)) : 0.05;
    if (durationMs >= 250 || Math.random() < sampleRate) {
      const rows = Array.isArray(result) ? result : [result];
      const totals = rows.reduce<{ read: number; written: number }>((sum, row: unknown) => {
        const meta = row && typeof row === "object" ? (row as { meta?: { rows_read?: number; rows_written?: number } }).meta : undefined;
        return { read: sum.read + (meta?.rows_read ?? 0), written: sum.written + (meta?.rows_written ?? 0) };
      }, { read: 0, written: 0 });
      const routing = (rows[rows.length - 1] as { meta?: { served_by_primary?: boolean; served_by_region?: string } } | undefined)?.meta;
      logEvent("database.query", { component: "d1", durationMs, count, rowsRead: totals.read, rowsWritten: totals.written,
        ...(typeof routing?.served_by_primary === "boolean" ? { servedByPrimary: routing.served_by_primary } : {}),
        ...(routing?.served_by_region && /^[A-Z]{2,8}$/.test(routing.served_by_region) ? { servedByRegion: routing.served_by_region } : {}),
      });
    }
    return result;
  } catch (error) {
    logEvent("database.query_failed", { component: "d1", durationMs: Math.round(performance.now() - started), count, code: "QUERY_FAILED" }, "error");
    throw error;
  }
}

const d1Handles = new WeakMap<object, Db>();

/** Scheduled jobs pass their binding explicitly; concurrent requests stay isolated. */
export async function runWithDatabaseBinding<T>(
  binding: D1Binding,
  operation: () => Promise<T>,
): Promise<T> {
  return await runInDatabaseRequest(binding, operation);
}

/**
 * Reads the D1 binding for the current request.
 *
 * The import is dynamic because `@opennextjs/cloudflare` is a devDependency and
 * the module throws when there is no Cloudflare context — which is the normal
 * case under Vitest and plain Node scripts.
 */
async function resolveD1Binding(): Promise<D1Binding | undefined> {
  const explicit = currentDatabaseRequest();
  if (explicit) {
    explicit.session ??= createDatabaseSession({ DB: explicit.binding });
    return explicit.session.getPrimaryBinding();
  }
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = getCloudflareContext();
    const binding = (env as { DB?: D1Binding }).DB;
    if (!binding && process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DATABASE !== "true") {
      throw new Error("Required Cloudflare D1 binding DB is missing");
    }
    return binding;
  } catch (error) {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DATABASE !== "true") {
      throw new Error("Cloudflare database context is unavailable; refusing local database fallback", { cause: error });
    }
    return undefined;
  }
}

async function resolveD1(): Promise<Db | undefined> {
  const binding = await resolveD1Binding();
  if (!binding) return undefined;
  const cached = d1Handles.get(binding);
  if (cached) return cached;
  const db = drizzleD1(binding, { schema });
  d1Handles.set(binding, db);
  return db;
}

/* ------------------------------------------------------------ Node fallback */

type NodeCache = { db: Db; sqlite: import("better-sqlite3").Database; close: () => void };

/**
 * Cached on `globalThis` because Next's dev server re-evaluates modules on every
 * hot reload. Without the cache each reload would open another file descriptor
 * and eventually hit SQLITE_BUSY.
 */
const globalCache = globalThis as unknown as { __pylabsDb?: NodeCache };
let nodeInitialization: Promise<Db> | undefined;

function sqliteFile(): string {
  return process.env.PYLABS_DB ?? process.env.MahadiLabs_DB ?? "pylabs.db";
}

async function resolveNode(): Promise<Db> {
  if (globalCache.__pylabsDb) return globalCache.__pylabsDb.db;
  // Concurrent first requests must not open competing connections.
  nodeInitialization ??= initializeNode().catch((error: unknown) => {
    nodeInitialization = undefined;
    throw error;
  });
  return await nodeInitialization;
}

async function initializeNode(): Promise<Db> {

  // The specifiers are deliberately runtime values. A literal dynamic import
  // is still followed by Next's output tracer and used to copy the native addon
  // into `.open-next`, even though this branch is unreachable when `env.DB`
  // exists. Node resolves these packages normally in local development; the
  // Worker build has no dependency edge to trace.
  const importNodeOnly = (specifier: string): Promise<unknown> =>
    import(/* webpackIgnore: true */ specifier);
  const [databaseModule, drizzleModule] = await Promise.all([
    importNodeOnly(["better", "sqlite3"].join("-")),
    importNodeOnly(["drizzle-orm", "better-sqlite3"].join("/")),
  ]);
  const Database = (
    databaseModule as { default: typeof import("better-sqlite3") }
  ).default;
  const drizzleSqlite = (
    drizzleModule as typeof import("drizzle-orm/better-sqlite3")
  ).drizzle;

  let sqlite: import("better-sqlite3").Database;
  try {
    sqlite = new Database(sqliteFile());
  } catch (error) {
    // The usual failure is not a bug in this app: pnpm blocks install scripts
    // unless the package is allow-listed, so the prebuilt binary was never
    // downloaded. Say so plainly rather than leaving a bare
    // "Could not locate the bindings file".
    if (error instanceof Error && /bindings file/i.test(error.message)) {
      throw new Error(
        "better-sqlite3's native binding is missing. With pnpm, run " +
          "`pnpm approve-builds` (or keep the `allowBuilds` entry in " +
          "pnpm-workspace.yaml) and reinstall. If no prebuilt binary exists " +
          `for your Node version (${process.version}), run ` +
          "`pnpm rebuild better-sqlite3`.",
        { cause: error },
      );
    }
    throw error;
  }

  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  // busy_timeout makes competing writers wait instead of failing immediately,
  // synchronous=NORMAL is safe under WAL, and mmap_size speeds up reads.
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");
  sqlite.pragma("mmap_size = 268435456"); // 256 MB

  // No DDL here. The schema is owned by migrations/ and applied by
  // `pnpm db:migrate:local` (Node) or `wrangler d1 migrations apply` (D1).

  const db = drizzleSqlite(sqlite, { schema }) as unknown as Db;
  globalCache.__pylabsDb = { db, sqlite, close: () => sqlite.close() };
  return db;
}

/* -------------------------------------------------------------- public API */

/**
 * Returns the database handle for the current request: the D1 binding when one
 * is present, otherwise local SQLite.
 *
 * Every function in `src/lib/queries.ts` starts by awaiting this.
 */
export async function getDb(): Promise<Db> {
  return (await resolveD1()) ?? (await resolveNode());
}

/** Primary-safe when invoked outside an established request scope. */
export async function getReadDb(): Promise<Db> {
  return getRequestDatabaseSession()?.getReadDb() ?? await getDb();
}

export function getRequestDatabaseSession(bookmark?: string): DatabaseSession | undefined {
  const request = currentDatabaseRequest();
  if (!request) return undefined;
  return request.session ??= createDatabaseSession({ DB: request.binding }, bookmark);
}

/** Route handlers in standalone OpenNext/dev receive the same isolation as Workers. */
export async function withDatabaseSession<T>(operation: () => Promise<T>, bookmark?: string): Promise<T> {
  if (currentDatabaseRequest()) {
    getRequestDatabaseSession(bookmark);
    return await operation();
  }
  const binding = await resolveD1Binding();
  if (!binding) return await operation();
  return await runInDatabaseRequest(binding, async () => {
    getRequestDatabaseSession(bookmark);
    return await operation();
  });
}

/** True when the active handle is Cloudflare D1 rather than local SQLite. */
export async function isD1Active(): Promise<boolean> {
  return (await resolveD1()) !== undefined;
}

/**
 * Number of rows a write affected, normalised across drivers.
 *
 * better-sqlite3 returns `{ changes, lastInsertRowid }`; D1 returns
 * `{ meta: { changes, last_row_id } }`. Several security-critical checks read
 * this (`approveAdminRecoveryRequest`, `consumeAdminRecoveryGrant`,
 * `setUserVerifiedPhone`) and compare it to exactly 1 to prove a
 * compare-and-set won the race, so getting it wrong would silently break
 * single-use enforcement.
 */
export function rowsWritten(result: unknown): number {
  if (!result || typeof result !== "object") return 0;
  const direct = (result as { changes?: unknown }).changes;
  if (typeof direct === "number") return direct;
  const meta = (result as { meta?: { changes?: unknown } }).meta;
  if (meta && typeof meta.changes === "number") return meta.changes;
  return 0;
}

/** Row id of the most recent insert, normalised across drivers. */
export function insertedRowId(result: unknown): number {
  if (!result || typeof result !== "object") return 0;
  const direct = (result as { lastInsertRowid?: unknown }).lastInsertRowid;
  if (typeof direct === "number") return direct;
  if (typeof direct === "bigint") return Number(direct);
  const meta = (result as { meta?: { last_row_id?: unknown } }).meta;
  if (meta && typeof meta.last_row_id === "number") return meta.last_row_id;
  return 0;
}

/**
 * Runs several statements as one unit of work.
 *
 * D1 has no interactive transactions — a callback cannot hold a transaction
 * open across awaits — so the portable primitive is `batch()`, which sends the
 * statements together and applies them atomically. On local SQLite there is no
 * `batch()`. Local statements execute synchronously inside the native driver's
 * transaction: no request can run on the shared connection between statements.
 *
 * Callers pass *unawaited* Drizzle builders. That is what allows the D1 path to
 * hand the whole array to `batch()`.
 */
export async function runAtomic(
  build: (db: Db) => readonly [unknown, ...unknown[]],
): Promise<void> {
  const db = await getDb();
  const statements = build(db);

  const batch = (db as { batch?: (s: readonly unknown[]) => Promise<unknown> })
    .batch;
  if (typeof batch === "function") {
    await measuredD1(async () => await batch.call(db, statements), statements.length);
    return;
  }

  const sqlite = globalCache.__pylabsDb?.sqlite;
  if (!sqlite) throw new Error("Local database connection is unavailable");
  sqlite.transaction(() => {
    for (const statement of statements) {
      if (!statement || typeof (statement as { run?: unknown }).run !== "function") {
        throw new TypeError("runAtomic requires unexecuted Drizzle write builders");
      }
      const result: unknown = (statement as { run: () => unknown }).run();
      if (result && typeof (result as { then?: unknown }).then === "function") {
        throw new TypeError("Local atomic statements must execute synchronously");
      }
    }
  })();
}

/* ------------------------------------------------------- portable raw SQL */

/**
 * Converts a `?`-placeholder SQL string plus its parameters into a Drizzle `SQL`
 * fragment that both drivers accept.
 *
 * The query layer contains a number of hand-written statements — the leaderboard
 * aggregate, the admin dashboard roll-ups, several compare-and-set updates —
 * that are clearer as SQL than as query-builder chains, and that were previously
 * issued through `better-sqlite3`'s `prepare(...).all(...)`. That API does not
 * exist on D1, so they are routed through `db.all/get/run(sql)` instead, which
 * does exist on both.
 *
 * Parameters stay bound: each `?` becomes an interpolated `sql` placeholder, so
 * values are never concatenated into the statement text. The count check turns a
 * placeholder/argument mismatch into an immediate, named error rather than a
 * confusing bind failure deeper in the driver — worth having, because these
 * statements are edited by hand.
 */
function toSql(query: string, params: readonly unknown[]): SQL {
  if (params.length > 100) throw new RangeError("D1 statements support at most 100 bound parameters; chunk this operation");
  const parts = query.split("?");
  if (parts.length - 1 !== params.length) {
    throw new Error(
      `SQL placeholder/parameter mismatch: statement has ${
        parts.length - 1
      } placeholders but ${params.length} parameters were supplied.`,
    );
  }
  const chunks: SQL[] = [];
  parts.forEach((part, index) => {
    if (part) chunks.push(sql.raw(part));
    if (index < params.length) chunks.push(sql`${params[index]}`);
  });
  return sql.join(chunks);
}

/** Runs a raw SELECT and returns every row. */
export async function rawAll<T>(
  query: string,
  ...params: readonly unknown[]
): Promise<T[]> {
  const statement = toSql(query, params);
  const binding = await resolveD1Binding();
  if (binding) {
    const result = await measuredD1(async () => await binding.prepare(query).bind(...params).all()) as { results?: T[] };
    return result.results ?? [];
  }
  return (await (await resolveNode()).all(statement)) as T[];
}

/** Replica-eligible display reads only. Authority checks must use rawAll/rawGet. */
export async function rawReadAll<T>(query: string, ...params: readonly unknown[]): Promise<T[]> {
  toSql(query, params);
  if (!/^\s*SELECT\b/i.test(query)) throw new TypeError("Replica display helpers accept SELECT only");
  const session = getRequestDatabaseSession();
  if (!session) return await rawAll<T>(query, ...params);
  const result = await measuredD1(async () => await session.read<T>(query, ...params)) as { results?: T[] };
  return result.results ?? [];
}

export async function rawReadGet<T>(query: string, ...params: readonly unknown[]): Promise<T | undefined> {
  return (await rawReadAll<T>(query, ...params))[0];
}

/** Runs a raw SELECT and returns the first row, or `undefined`. */
export async function rawGet<T>(
  query: string,
  ...params: readonly unknown[]
): Promise<T | undefined> {
  const statement = toSql(query, params);
  const binding = await resolveD1Binding();
  if (binding) {
    const result = await measuredD1(async () => await binding.prepare(query).bind(...params).all()) as { results?: T[] };
    return result.results?.[0];
  }
  const row = await (await resolveNode()).get(statement);
  return (row ?? undefined) as T | undefined;
}

/** Runs a raw write and returns the number of rows it changed. */
export async function rawRun(
  query: string,
  ...params: readonly unknown[]
): Promise<number> {
  const statement = toSql(query, params);
  const binding = await resolveD1Binding();
  if (binding) return rowsWritten(await measuredD1(async () => await binding.prepare(query).bind(...params).run()));
  return rowsWritten(await (await resolveNode()).run(statement));
}

export type RawStatement = { sql: string; params?: readonly unknown[] };
export type AtomicWriteResult = { changes: number; lastInsertRowid: number };

/** Atomic SQL writes; never hold a database transaction across network/R2 work. */
export async function rawBatch(statements: readonly RawStatement[]): Promise<AtomicWriteResult[]> {
  if (statements.length === 0) return [];
  if (statements.length > 100) throw new RangeError("Atomic batches are limited to 100 statements");
  for (const statement of statements) toSql(statement.sql, statement.params ?? []);
  const binding = await resolveD1Binding();
  if (binding) {
    const results = await measuredD1(async () => await binding.batch(statements.map((statement) =>
      binding.prepare(statement.sql).bind(...(statement.params ?? [])),
    )), statements.length);
    return results.map((result: unknown) => ({ changes: rowsWritten(result), lastInsertRowid: insertedRowId(result) }));
  }
  await resolveNode();
  const sqlite = globalCache.__pylabsDb?.sqlite;
  if (!sqlite) throw new Error("Local database connection is unavailable");
  return sqlite.transaction(() => statements.map((statement) => {
    const result = sqlite.prepare(statement.sql).run(...(statement.params ?? []));
    return { changes: result.changes, lastInsertRowid: Number(result.lastInsertRowid) };
  }))();
}

/**
 * Closes the local SQLite handle. Used by tests and by CLI scripts so the
 * process can exit and the WAL is checkpointed. A no-op on D1.
 */
export function closeLocalDb(): void {
  globalCache.__pylabsDb?.close();
  globalCache.__pylabsDb = undefined;
  nodeInitialization = undefined;
}
