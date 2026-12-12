import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../../script/migrations";

const state = vi.hoisted(() => ({ db: undefined as Database.Database | undefined }));
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({
  rawRun: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).run(...params).changes,
}));
import { eraseOwnAccount } from "../../src/lib/account-erasure";
import { sessionTokenHash } from "../../src/lib/auth-security";

const now = Date.now();
const bearer = "fixture-bearer-account-erasure";
beforeEach(() => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  const insert = state.db.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)");
  insert.run(1, "erase@example.test", "eraseuser", "Erase", "hash", now);
  insert.run(2, "remain@example.test", "remainuser", "Remain", "hash", now);
  state.db.prepare("INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES(?,?,?,?)")
    .run(sessionTokenHash(bearer), 1, now, now + 60_000);
});
afterEach(() => { state.db?.close(); });

describe("self-service account erasure transaction", () => {
  it("erases only the bearer owner and queues physical storage without refunding retained bytes", async () => {
    const db = state.db!;
    db.prepare("INSERT INTO feedback(user_id,message,created_at) VALUES(1,'Name and identifying screenshot',?)").run(now);
    db.prepare("INSERT INTO feedback(user_id,message,created_at) VALUES(NULL,'Anonymous separate feedback',?)").run(now);
    db.prepare("INSERT INTO files(id,user_id,name,mime_type,size,storage_key,kind,created_at) VALUES(1,1,'lesson.py','text/x-python',42,'erase-object','code',?)").run(now);
    db.prepare("INSERT INTO file_shares(file_id,recipient_user_id,share_key,created_at) VALUES(1,2,'user:2',?)").run(now);
    db.prepare("INSERT INTO public_code_links(id,file_id,user_id,created_at) VALUES('erasure-link-0123456789',1,1,?)").run(now);
    db.prepare("INSERT INTO user_messages(user_id,body,feedback_id,created_at) VALUES(1,'Private reply',(SELECT id FROM feedback WHERE user_id=1),?)").run(now);
    db.prepare("INSERT INTO streak_freezes(user_id,available,used_dates,checked_day,run_days,updated_at) VALUES(1,1,'[\"2026-12-01\"]','2026-12-02',9,?)").run(now);
    db.prepare("INSERT INTO classes(id,teacher_id,name,code,created_at) VALUES(1,1,'Taught class','ABCD2345',?)").run(now);
    db.prepare("INSERT INTO classes(id,teacher_id,name,code,created_at) VALUES(2,2,'Joined class','EFGH6789',?)").run(now);
    db.prepare("INSERT INTO class_members(class_id,user_id,joined_at) VALUES(1,2,?),(2,1,?)").run(now, now);
    db.prepare("INSERT INTO notes(id,user_id,lesson_id,body,updated_at) VALUES(1,1,'general','Shared note',?)").run(now);
    db.prepare("INSERT INTO class_file_shares(class_id,file_id,shared_by,created_at) VALUES(2,1,1,?)").run(now);
    db.prepare("INSERT INTO class_note_shares(class_id,note_id,shared_by,created_at) VALUES(2,1,1,?)").run(now);
    const retainedBefore = db.prepare("SELECT retained_bytes FROM storage_accounts WHERE scope='global'").get();
    expect(await eraseOwnAccount(1, bearer, now)).toBe(true);
    expect(db.prepare("SELECT id FROM classes").all()).toEqual([{ id: 2 }]);
    for (const table of ["sessions", "files", "file_shares", "public_code_links", "user_messages", "streak_freezes", "class_members", "class_file_shares", "class_note_shares"]) {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
    }
    expect(db.prepare("SELECT message FROM feedback").all()).toEqual([{ message: "Anonymous separate feedback" }]);
    expect(db.prepare("SELECT id FROM users").all()).toEqual([{ id: 2 }]);
    expect(db.prepare("SELECT object_key,reconciled FROM orphan_cleanup_queue").all()).toEqual([{ object_key: "erase-object", reconciled: 0 }]);
    expect(db.prepare("SELECT retained_bytes FROM storage_accounts WHERE scope='global'").get()).toEqual(retainedBefore);
    expect(db.prepare("SELECT user_id,state FROM storage_objects WHERE object_key='erase-object'").get()).toEqual({ user_id: null, state: "deleting" });
    expect(db.pragma("foreign_key_check")).toEqual([]);
    expect(await eraseOwnAccount(1, bearer, now)).toBe(false);
  });
  it("rejects another account ID and a session revoked by a concurrent password reset", async () => {
    expect(await eraseOwnAccount(2, bearer, now)).toBe(false);
    state.db!.prepare("UPDATE users SET password_hash='changed' WHERE id=1").run();
    expect(await eraseOwnAccount(1, bearer, now)).toBe(false);
    expect(state.db!.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({ n: 2 });
  });
  it("rejects stale, expired, disabled and operator sessions", async () => {
    expect(await eraseOwnAccount(1, bearer, now + 16 * 60_000)).toBe(false);
    state.db!.prepare("UPDATE users SET active=0 WHERE id=1").run();
    expect(await eraseOwnAccount(1, bearer, now)).toBe(false);
    state.db!.prepare("UPDATE users SET active=1,role='admin' WHERE id=1").run();
    expect(await eraseOwnAccount(1, bearer, now)).toBe(false);
    expect(await eraseOwnAccount(Number.NaN, bearer, now)).toBe(false);
  });
});
