import "server-only";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import type { D1Binding, Db } from "./client";

type NativeSession = ReturnType<D1Binding["withSession"]>;
type Prepared = ReturnType<D1Binding["prepare"]>;

/** Opaque D1 bookmarks are version hints, never authentication credentials. */
export function validBookmark(value: string | null | undefined): string | undefined {
  return value && value.length <= 1024 && /^[\x21-\x7e]+$/.test(value)
    && value !== "first-primary" && value !== "first-unconstrained" ? value : undefined;
}

/**
 * One instance per incoming request. Explicit replica reads have sequential
 * consistency. Every authority read and mutation uses D1's always-primary
 * binding; a primary operation invalidates the replica cursor after completion.
 */
export class DatabaseSession {
  private readSession: NativeSession | undefined;
  private readDb: Db | undefined;
  private dirty = false;
  private readonly primaryBinding: D1Binding;
  private readonly primaryDb: Db;

  constructor(private readonly binding: D1Binding, private readonly bookmark?: string) {
    const changed = () => { this.dirty = true; };
    const wrapStatement = (statement: Prepared): Prepared => new Proxy(statement, {
      get(target, property) {
        const value: unknown = Reflect.get(target, property, target);
        if (property === "bind") return (...args: unknown[]) => wrapStatement(target.bind(...args));
        if (typeof value !== "function") return value;
        if (["all", "run", "raw", "first"].includes(String(property))) {
          return async (...args: unknown[]) => {
            try { return await Reflect.apply(value, target, args); }
            finally { changed(); }
          };
        }
        return value.bind(target);
      },
    });
    this.primaryBinding = new Proxy(binding, {
      get(target, property) {
        if (property === "prepare") return (query: string) => wrapStatement(target.prepare(query));
        const value: unknown = Reflect.get(target, property, target);
        if (typeof value !== "function") return value;
        if (property === "batch" || property === "exec") return async (...args: unknown[]) => {
          try { return await Reflect.apply(value, target, args); }
          finally { changed(); }
        };
        return value.bind(target);
      },
    });
    this.primaryDb = drizzle(this.primaryBinding, { schema });
  }

  /** This is also the handle for authorization reads; it never uses replicas. */
  getWriteDb(): Db { return this.primaryDb; }
  getPrimaryBinding(): D1Binding { return this.primaryBinding; }

  private nativeReadBinding(): NativeSession {
    if (!this.readSession || this.dirty) {
      // A primary query after a write is the consistency barrier. A time-based
      // five-second preference cannot prove replica freshness and is not used.
      this.readSession = this.binding.withSession(this.dirty ? "first-primary" : validBookmark(this.bookmark) ?? "first-unconstrained");
      this.dirty = false;
    }
    return this.readSession;
  }

  /** Execute one display SELECT without exposing a cacheable native session. */
  async read<T = Record<string, unknown>>(query: string, ...params: unknown[]): Promise<{ results: T[] }> {
    if (!/^\s*SELECT\b/i.test(query)) throw new TypeError("Replica display handles accept SELECT only");
    if (params.length > 100) throw new RangeError("D1 statements support at most 100 bound parameters");
    return await this.nativeReadBinding().prepare(query).bind(...params).all() as { results: T[] };
  }

  getReadDb(): Db {
    if (this.readDb) return this.readDb;
    // Resolve at execution, not when a builder is constructed: a caller may
    // retain this Drizzle handle across a primary write in the same request.
    const statements = new WeakMap<Prepared, { query: string; params: unknown[] }>();
    const prepare = (query: string, params: unknown[] = []): Prepared => {
      if (!/^\s*SELECT\b/i.test(query)) throw new TypeError("Replica display handles accept SELECT only");
      const statement = new Proxy({} as Prepared, {
        get: (_target, property) => {
          if (property === "bind") return (...values: unknown[]) => prepare(query, values);
          if (!["all", "run", "raw", "first"].includes(String(property))) return undefined;
          return (...args: unknown[]) => {
            const target = this.nativeReadBinding().prepare(query).bind(...params);
            const operation = Reflect.get(target, property, target) as (...values: unknown[]) => unknown;
            return Reflect.apply(operation, target, args);
          };
        },
      });
      statements.set(statement, { query, params });
      return statement;
    };
    const binding = {
      prepare,
      batch: async (batch: Prepared[]) => {
        const session = this.nativeReadBinding();
        return await session.batch(batch.map(statement => {
          const source = statements.get(statement);
          if (!source) throw new TypeError("Unknown read statement");
          return session.prepare(source.query).bind(...source.params);
        }));
      },
    };
    // Drizzle uses prepare/batch; this facade deliberately has no exec method.
    return this.readDb = drizzle(binding as unknown as D1Binding, { schema });
  }

  /** Never return a bookmark that predates a completed primary operation. */
  async getBookmark(): Promise<string | null> {
    if (this.dirty) await this.nativeReadBinding().prepare("SELECT 1 AS consistency_barrier").all();
    // A concurrent primary operation can complete while the barrier awaits.
    // Withhold the optional hint instead of returning an older snapshot.
    if (this.dirty) return null;
    return this.readSession?.getBookmark() ?? null;
  }
}

export function createDatabaseSession(env: { DB: D1Binding }, bookmark?: string): DatabaseSession {
  return new DatabaseSession(env.DB, validBookmark(bookmark));
}
