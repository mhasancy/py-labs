import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-read-budget-"));
process.env.PYLABS_DB = join(directory, "test.db");
let db: Database.Database;
let close: () => void;
let playgroundRunsCount: (userId: number) => Promise<number>;

beforeAll(async () => {
  db = new Database(process.env.PYLABS_DB);
  db.pragma("foreign_keys=ON");
  for (const name of readdirSync("migrations").filter(name => /^\d+_.+\.sql$/.test(name) && name < "0016").sort()) {
    db.exec(readFileSync(join("migrations", name), "utf8"));
  }
  db.prepare("INSERT INTO users(id,email,username,name,password_hash,created_at) VALUES(1,'one@example.invalid','oneuser','One','',0),(2,'two@example.invalid','twouser','Two','',0)").run();
  const add = db.prepare("INSERT INTO activity(user_id,kind,detail,created_at) VALUES(?,?,'',0)");
  db.transaction(() => {
    for (let index = 0; index < 2000; index++) add.run(1, "playground");
    add.run(1, "other"); add.run(null, "playground");
  })();
  db.exec(readFileSync("migrations/0016_read_budget.sql", "utf8"));
  ({ closeLocalDb: close } = await import("@/db/client"));
  ({ playgroundRunsCount } = await import("@/db/queries/analytics"));
});
afterAll(() => { close?.(); db?.close(); rmSync(directory, { recursive: true, force: true }); });

const count = (id: number) => (db.prepare("SELECT playground_runs n FROM user_learning_stats WHERE user_id=?").get(id) as { n: number } | undefined)?.n ?? 0;
const recount = (id: number) => (db.prepare("SELECT COUNT(*) n FROM activity WHERE user_id=? AND kind='playground'").get(id) as { n: number }).n;

describe("D1 read-budget migration", () => {
  it("backfills existing activity once and reads a single primary-key summary", async () => {
    expect(await playgroundRunsCount(1)).toBe(2000);
    expect(await playgroundRunsCount(2)).toBe(0);
    expect(await playgroundRunsCount(999)).toBe(0);
    const plan = db.prepare("EXPLAIN QUERY PLAN SELECT playground_runs FROM user_learning_stats WHERE user_id=1").all();
    expect(JSON.stringify(plan)).toContain("INTEGER PRIMARY KEY");
    expect(JSON.stringify(plan)).not.toContain("activity");
  });

  it("tracks inserts, deletes, ownership and kind changes transactionally", () => {
    const id = db.prepare("INSERT INTO activity(user_id,kind,detail,created_at) VALUES(1,'playground','',0)").run().lastInsertRowid;
    expect(count(1)).toBe(2001);
    db.prepare("UPDATE activity SET user_id=2 WHERE id=?").run(id);
    expect(count(1)).toBe(2000); expect(count(2)).toBe(1);
    db.prepare("UPDATE activity SET kind='other' WHERE id=?").run(id);
    expect(count(2)).toBe(0);
    db.prepare("UPDATE activity SET kind='playground' WHERE id=?").run(id);
    db.prepare("UPDATE activity SET kind='playground' WHERE id=?").run(id);
    expect(count(2)).toBe(1);
    db.prepare("UPDATE activity SET user_id=NULL WHERE id=?").run(id);
    expect(count(2)).toBe(0);
    db.prepare("UPDATE activity SET user_id=2 WHERE id=?").run(id);
    db.prepare("DELETE FROM activity WHERE id=?").run(id);
    expect(count(1)).toBe(recount(1)); expect(count(2)).toBe(recount(2));
    const rollback = db.transaction(() => {
      db.prepare("INSERT INTO activity(user_id,kind,detail,created_at) VALUES(1,'playground','',0)").run();
      throw new Error("rollback fixture");
    });
    expect(rollback).toThrow("rollback fixture");
    expect(count(1)).toBe(2000);
  });

  it("uses partial indexes that exclude finalized and unverified history", () => {
    const recent = JSON.stringify(db.prepare("EXPLAIN QUERY PLAN SELECT id,score FROM quiz_attempts WHERE user_id=1 AND verified=1 ORDER BY created_at DESC LIMIT 10").all());
    const expired = JSON.stringify(db.prepare("EXPLAIN QUERY PLAN SELECT id FROM issued_assessment_attempts WHERE finalized_at IS NULL AND expires_at<1 LIMIT 5000").all());
    expect(recent).toContain("quiz_verified_user_recent");
    expect(expired).toContain("issued_unfinished_expiry");
  });

  it("erases counters with the account without failing activity cascade cleanup", () => {
    db.prepare("DELETE FROM users WHERE id=1").run();
    expect(count(1)).toBe(0);
    expect(recount(1)).toBe(0);
    expect(db.pragma("foreign_key_check")).toEqual([]);
  });
});
