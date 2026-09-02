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
import { drizzle as drizzleD1 } from "drizzle-orm/d1";
import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import * as schema from "./schema";

export { schema };

/** Drizzle database handle, in the async shape shared by both drivers. */
type DrizzleD1 = ReturnType<typeof drizzleD1<typeof schema>>;
type D1Binding = Parameters<typeof drizzleD1>[0];

/**
 * The subset of the Drizzle surface `src/lib/queries.ts` is allowed to use.
 * Deliberately narrow: it is the contract both drivers satisfy. Anything absent
 * here (`better-sqlite3`'s `.pragma()`, D1's `.withSession()`) is driver
 * specific and must not leak into query code.
 */
export type Db = DrizzleD1;

let cachedD1: Db | undefined;

/**
 * Reads the D1 binding for the current request.
 *
 * The import is dynamic because `@opennextjs/cloudflare` is a devDependency and
 * the module throws when there is no Cloudflare context — which is the normal
 * case under Vitest and plain Node scripts.
 */
async function resolveD1(): Promise<Db | undefined> {
  if (cachedD1) return cachedD1;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = getCloudflareContext();
    const binding = (env as { DB?: D1Binding }).DB;
    if (!binding) return undefined;
    // Safe to cache: the binding object is stable for the isolate's lifetime.
    cachedD1 = drizzleD1(binding, { schema });
    return cachedD1;
  } catch {
    return undefined;
  }
}

/* ------------------------------------------------------------ Node fallback */

type NodeCache = { db: Db; close: () => void };

/**
 * Cached on `globalThis` because Next's dev server re-evaluates modules on every
 * hot reload. Without the cache each reload would open another file descriptor
 * and eventually hit SQLITE_BUSY.
 */
const globalCache = globalThis as unknown as { __pyquestDb?: NodeCache };

function sqliteFile(): string {
  return process.env.PYQUEST_DB ?? process.env.MahadiLabs_DB ?? "pyquest.db";
}

async function resolveNode(): Promise<Db> {
  if (globalCache.__pyquestDb) return globalCache.__pyquestDb.db;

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
  globalCache.__pyquestDb = { db, close: () => sqlite.close() };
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
 * `batch()`, and the statements are simply awaited in order inside a real
 * `BEGIN`/`COMMIT`.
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
    await batch.call(db, statements);
    return;
  }

  // Local SQLite. `db.run(sql)` reaches the same connection the builders use,
  // so the explicit transaction wraps them. Awaiting a Drizzle builder executes
  // it, which is exactly what is wanted here.
  await db.run(sql.raw("BEGIN"));
  try {
    for (const statement of statements) {
      await (statement as Promise<unknown>);
    }
    await db.run(sql.raw("COMMIT"));
  } catch (error) {
    await db.run(sql.raw("ROLLBACK"));
    throw error;
  }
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
  const db = await getDb();
  return (await db.all(toSql(query, params))) as T[];
}

/** Runs a raw SELECT and returns the first row, or `undefined`. */
export async function rawGet<T>(
  query: string,
  ...params: readonly unknown[]
): Promise<T | undefined> {
  const db = await getDb();
  const row = await db.get(toSql(query, params));
  return (row ?? undefined) as T | undefined;
}

/** Runs a raw write and returns the number of rows it changed. */
export async function rawRun(
  query: string,
  ...params: readonly unknown[]
): Promise<number> {
  const db = await getDb();
  return rowsWritten(await db.run(toSql(query, params)));
}

/**
 * Closes the local SQLite handle. Used by tests and by CLI scripts so the
 * process can exit and the WAL is checkpointed. A no-op on D1.
 */
export function closeLocalDb(): void {
  globalCache.__pyquestDb?.close();
  globalCache.__pyquestDb = undefined;
}
