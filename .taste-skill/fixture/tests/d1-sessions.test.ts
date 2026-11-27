import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { sql } from "drizzle-orm";
vi.mock("server-only", () => ({}));
import { DatabaseSession, validBookmark } from "@/db/database-session";
import { currentDatabaseRequest, runInDatabaseRequest } from "@/lib/database-request-context";
import { getRequestDatabaseSession, rawGet, rawReadGet, rawRun, rawBatch, type D1Binding } from "@/db/client";

const require = createRequire(import.meta.url);
const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare") as {
  Miniflare: new (options: unknown) => { getD1Database(name: string): Promise<D1Binding>; dispose(): Promise<void> };
  convertV4MiniflareOptions(options: Record<string, unknown>): unknown;
};
let runtime: InstanceType<typeof Miniflare>;
let binding: D1Binding;
beforeAll(async () => {
  runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, compatibilityDate: "2026-09-02", d1Databases: ["DB"], cf: false,
    script: "export default { fetch(){ return new Response('ok'); } }", unsafeRegisterWorker: false }));
  binding = await runtime.getD1Database("DB");
  await binding.exec("CREATE TABLE session_test (id INTEGER PRIMARY KEY, value INTEGER NOT NULL)");
  await binding.prepare("INSERT INTO session_test VALUES (1,0)").run();
}, 90000);
afterAll(async () => { await runtime?.dispose(); }, 30000);

describe("native D1 Sessions API", () => {
  it("preserves read-after-write through primary Drizzle and raw handles", async () => {
    await runInDatabaseRequest(binding, async () => {
      const session = getRequestDatabaseSession()!;
      await rawReadGet("SELECT value FROM session_test WHERE id=1");
      await session.getWriteDb().run(sql`UPDATE session_test SET value=7 WHERE id=1`);
      expect(await rawReadGet("SELECT value FROM session_test WHERE id=1")).toEqual({ value: 7 });
      await rawRun("UPDATE session_test SET value=9 WHERE id=1");
      expect(await rawReadGet("SELECT value FROM session_test WHERE id=1")).toEqual({ value: 9 });
      expect(await session.getBookmark()).toEqual(expect.any(String));
      expect(await rawGet("SELECT value FROM session_test WHERE id=1")).toEqual({ value: 9 });
    });
  });
  it("runs native atomic batches through the primary statement proxy", async () => {
    await runInDatabaseRequest(binding, async () => {
      const result = await rawBatch([{ sql: "UPDATE session_test SET value=value+1 WHERE id=1" }, { sql: "UPDATE session_test SET value=value+1 WHERE id=1" }]);
      expect(result.map(row => row.changes)).toEqual([1, 1]);
      expect(await rawReadGet("SELECT value FROM session_test WHERE id=1")).toEqual({ value: 11 });
    });
  });
  it("refreshes retained display handles and prepared builders after primary mutations", async () => {
    await runInDatabaseRequest(binding, async () => {
      const session = getRequestDatabaseSession()!;
      const reader = session.getReadDb();
      const pending = reader.select({ value: sql<number>`value` }).from(sql`session_test`).where(sql`id=1`);
      await session.getPrimaryBinding().prepare("UPDATE session_test SET value=15 WHERE id=1").run();
      expect(await pending).toEqual([{ value: 15 }]);
      expect(await reader.all(sql`SELECT value FROM session_test WHERE id=1`)).toEqual([{ value: 15 }]);
      const batches = await reader.batch([reader.select({ value: sql<number>`value` }).from(sql`session_test`).where(sql`id=1`)]);
      expect(batches).toEqual([[{ value: 15 }]]);
      await expect(async () => await reader.run(sql`DELETE FROM session_test`)).rejects.toMatchObject({ cause: expect.objectContaining({ message: "Replica display handles accept SELECT only" }) });
      expect(await rawGet("SELECT value FROM session_test WHERE id=1")).toEqual({ value: 15 });
      expect(await session.getBookmark()).toEqual(expect.any(String));
    });
  });
  it("never shares a session or bookmark across overlapping requests", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const seen: DatabaseSession[] = [];
    await Promise.all([
      runInDatabaseRequest(binding, async () => { seen.push(getRequestDatabaseSession()!); await gate; expect(getRequestDatabaseSession() === seen[0]).toBe(true); }),
      runInDatabaseRequest(binding, async () => { seen.push(getRequestDatabaseSession()!); release(); await Promise.resolve(); expect(getRequestDatabaseSession() === seen[1]).toBe(true); }),
    ]);
    expect(seen[0] === seen[1]).toBe(false);
    expect(currentDatabaseRequest()).toBeUndefined();
    expect(getRequestDatabaseSession()).toBeUndefined();
  });
  it("reuses only nested scopes and restores context after errors", async () => {
    await expect(runInDatabaseRequest(binding, async () => {
      const initial = currentDatabaseRequest();
      await runInDatabaseRequest(binding, async () => expect(currentDatabaseRequest() === initial).toBe(true));
      throw new Error("synthetic");
    })).rejects.toThrow("synthetic");
    expect(currentDatabaseRequest()).toBeUndefined();
  });
  it("blocks accidental replica writes and rejects malformed bookmarks", async () => {
    await expect(rawReadGet("DELETE FROM session_test")).rejects.toThrow("SELECT only");
    expect(validBookmark("abc-123")).toBe("abc-123");
    for (const value of ["", "first-primary", "first-unconstrained", "bad\nheader", "x".repeat(1025)]) expect(validBookmark(value)).toBeUndefined();
  });
});

describe("explicit routing under simulated replica lag", () => {
  it("withholds a bookmark when a primary write completes during its awaited barrier", async () => {
    let latest = 1;
    let release: () => void = () => undefined;
    let entered: () => void = () => undefined;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const started = new Promise<void>(resolve => { entered = resolve; });
    const fake = {
      prepare() { return { async run() { latest++; return { results: [], meta: { changes: 1 } }; } }; },
      withSession() {
        const selected = latest;
        return { prepare() { return { async all() { entered(); await gate; return { results: [] }; } }; }, getBookmark() { return `version-${selected}`; } };
      },
    } as unknown as D1Binding;
    const session = new DatabaseSession(fake);
    await session.getPrimaryBinding().prepare("UPDATE users SET active=1").run();
    const pending = session.getBookmark();
    await started;
    await session.getPrimaryBinding().prepare("UPDATE users SET active=0").run();
    release();
    expect(await pending).toBeNull();
    expect(await session.getBookmark()).toBe("version-3");
    await expect(session.read("DELETE FROM users")).rejects.toThrow("SELECT only");
    await expect(session.read("SELECT 1", ...Array(101).fill(1))).rejects.toThrow("100 bound parameters");
  });
  it("keeps authorization on primary and applies a primary barrier after a write", async () => {
    const constraints: string[] = [];
    let latest = 1;
    const prepared = (primary: boolean, selected: number) => ({
      bind() { return this; },
      async all() { return { results: [{ value: primary ? latest : selected }], meta: { changes: 0 } }; },
      async run() { latest++; return { results: [], meta: { changes: 1 } }; },
    });
    const fake = {
      prepare: () => prepared(true, latest),
      withSession(constraint: string) {
        constraints.push(constraint);
        const selected = constraint === "first-primary" ? latest : 0;
        return { prepare: () => prepared(false, selected), getBookmark: () => `version-${selected}` };
      },
    } as unknown as D1Binding;
    const session = new DatabaseSession(fake, "version-0");
    expect((await session.read("SELECT 1")).results).toEqual([{ value: 0 }]);
    expect((await session.getPrimaryBinding().prepare("SELECT active FROM users").all()).results).toEqual([{ value: 1 }]);
    await session.getPrimaryBinding().prepare("UPDATE users SET active=0").bind().run();
    expect((await session.read("SELECT 1")).results).toEqual([{ value: 2 }]);
    expect(constraints).toEqual(["version-0", "first-primary"]);
    expect(await session.getBookmark()).toBe("version-2");
  });
});
