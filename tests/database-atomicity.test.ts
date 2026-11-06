import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";
import { eq } from "drizzle-orm";
import { applyLocalMigrations } from "../script/migrations";

vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-atomicity-"));
process.env.PYLABS_DB = join(directory, "test.db");
let client: typeof import("@/db/client");
let tables: typeof import("@/db/schema");
let sqlite: Database.Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  sqlite.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'atomic@example.invalid','atomic','Atomic','',?)").run(Date.now());
  client = await import("@/db/client");
  tables = await import("@/db/schema");
  await client.rawRun("INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(1,'atomic','initial',?)", Date.now());
});
afterAll(() => { client.closeLocalDb(); sqlite.close(); rmSync(directory, {recursive:true,force:true}); });

describe("database atomicity security boundary", () => {
  it("concurrent transactions and unrelated readers never observe an empty replacement", async () => {
    const operations: Promise<unknown>[] = [];
    for (let index=0; index<20; index+=1) {
      operations.push(client.runAtomic((db) => [
        db.delete(tables.notes).where(eq(tables.notes.userId,1)),
        db.insert(tables.notes).values({userId:1,lessonId:"atomic",body:String(index),updatedAt:Date.now()}),
      ]));
      operations.push(client.rawGet<{count:number}>("SELECT COUNT(*) count FROM notes WHERE user_id=1").then((row) => expect(row?.count).toBe(1)));
    }
    await expect(Promise.all(operations)).resolves.toHaveLength(40);
  });

  it("rolls back all statements and aggregate triggers when a batch fails", async () => {
    await expect(client.rawBatch([
      {sql:"UPDATE users SET name='Changed' WHERE id=1"},
      {sql:"INSERT INTO notes(user_id,lesson_id,body,updated_at) VALUES(999,'bad','',0)"},
    ])).rejects.toThrow();
    expect(await client.rawGet("SELECT name FROM users WHERE id=1")).toEqual({name:"Atomic"});
    expect(await client.rawGet("SELECT name FROM user_learning_stats WHERE user_id=1")).toEqual({name:"Atomic"});
  });

  it("enforces the D1 bound-parameter budget before execution", async () => {
    await expect(client.rawAll(`SELECT ${Array.from({length:101},()=>"?").join(",")}`, ...Array.from({length:101},()=>1))).rejects.toThrow("at most 100");
  });

  it("keeps explicit scheduled-job bindings separate across asynchronous requests", async () => {
    const calls: string[] = [];
    const binding = (label:string) => ({
      prepare: (sql:string) => ({bind: (...params:unknown[]) => ({sql,params})}),
      batch: async () => { calls.push(label); await Promise.resolve(); return [{meta:{changes:1,last_row_id:1}}]; },
    }) as unknown as import("@/db/client").D1Binding;
    await Promise.all(["first","second"].map(async (label) => await client.runWithDatabaseBinding(binding(label),async () => {
      await Promise.resolve();
      expect(await client.rawBatch([{sql:"UPDATE example SET value=?",params:[label]}])).toEqual([{changes:1,lastInsertRowid:1}]);
    })));
    expect(calls.sort()).toEqual(["first","second"]);
  });
});
