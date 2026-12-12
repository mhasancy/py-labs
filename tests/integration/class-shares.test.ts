import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../../script/migrations";

// Sharing files and notes with a class (migration 0046), against real migrated SQLite.
const state = vi.hoisted(() => ({ db: undefined as Database.Database | undefined }));
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({
  rawRun: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).run(...params).changes,
  rawGet: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).get(...params),
  rawAll: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).all(...params),
}));
import {
  MAX_CLASS_NOTE_SHARES,
  classSpace,
  createClass,
  deleteClass,
  fileSharedWithClassOf,
  joinClass,
  leaveClass,
  listOwnClassFileShares,
  listOwnClassNoteShares,
  listShareTargets,
  removeClassMember,
  shareFileWithClass,
  shareNoteWithClass,
  unshareFromClass,
} from "../../src/db/queries/classes";

const now = Date.now();
const addUser = (id: number, name: string) =>
  state.db!.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)")
    .run(id, `u${id}@example.test`, `user${id}`, name, "hash", now);
const addFile = (id: number, owner: number, name = `file${id}.py`) =>
  state.db!.prepare("INSERT INTO files (id,user_id,name,mime_type,size,storage_key,created_at) VALUES (?,?,?,?,?,?,?)")
    .run(id, owner, name, "text/x-python", 10, `key-${id}`, now);
const addNote = (id: number, owner: number, key = "general", body = "note body") =>
  state.db!.prepare("INSERT INTO notes (id,user_id,lesson_id,body,updated_at) VALUES (?,?,?,?,?)").run(id, owner, key, body, now);
const count = (table: string) => (state.db!.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

let classId = 0;
beforeEach(async () => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  addUser(1, "Teacher");
  addUser(2, "Asha");
  addUser(3, "Babu");
  addUser(4, "Outsider");
  const made = await createClass(1, "Class 9A");
  if (!made.ok) throw new Error("class not made");
  classId = made.id;
  await joinClass(2, made.code);
  await joinClass(3, made.code);
  addFile(10, 2);
  addFile(11, 1, "worksheet.pdf");
  addFile(12, 4);
  addNote(20, 2, "general", "Asha's note");
  addNote(21, 4);
});
afterEach(() => { state.db?.close(); });

describe("sharing with a class", () => {
  it("lists the classes a person can share into", async () => {
    expect(await listShareTargets(1)).toEqual([{ id: classId, name: "Class 9A", teaching: true }]);
    expect(await listShareTargets(2)).toEqual([{ id: classId, name: "Class 9A", teaching: false }]);
    expect(await listShareTargets(4)).toEqual([]);
  });

  it("lets a member and the teacher share their own items once, and shows them to the class", async () => {
    expect(await shareFileWithClass(2, 10, classId)).toEqual({ ok: true, already: false });
    expect(await shareFileWithClass(2, 10, classId)).toEqual({ ok: true, already: true });
    expect(await shareFileWithClass(1, 11, classId)).toEqual({ ok: true, already: false });
    expect(await shareNoteWithClass(2, 20, classId)).toEqual({ ok: true, already: false });

    const seenByBabu = await classSpace(3, classId);
    expect(seenByBabu?.teaching).toBe(false);
    expect(seenByBabu?.teacherName).toBe("Teacher");
    expect(seenByBabu?.files.map((file) => file.id).sort()).toEqual([10, 11]);
    expect(seenByBabu?.notes.map((note) => [note.id, note.body, note.ownerName])).toEqual([[20, "Asha's note", "Asha"]]);
    expect((await classSpace(1, classId))?.teaching).toBe(true);
    expect(await listOwnClassFileShares(2)).toEqual([{ itemId: 10, classId, className: "Class 9A" }]);
    expect(await listOwnClassNoteShares(2)).toEqual([{ itemId: 20, classId, className: "Class 9A" }]);
  });

  it("refuses someone else's item, an outsider, and a quarantined file", async () => {
    expect(await shareFileWithClass(2, 11, classId)).toEqual({ ok: false, error: "not_allowed" });
    expect(await shareFileWithClass(4, 12, classId)).toEqual({ ok: false, error: "not_allowed" });
    expect(await shareNoteWithClass(4, 21, classId)).toEqual({ ok: false, error: "not_allowed" });
    state.db!.prepare("UPDATE files SET quarantined = 1 WHERE id = 10").run();
    expect(await shareFileWithClass(2, 10, classId)).toEqual({ ok: false, error: "not_allowed" });
    expect(count("class_file_shares") + count("class_note_shares")).toBe(0);
  });

  it("keeps the class page from outsiders and the download to the class", async () => {
    await shareFileWithClass(2, 10, classId);
    expect(await classSpace(4, classId)).toBeNull();
    expect(await fileSharedWithClassOf(10, 3)).toBe(true);
    expect(await fileSharedWithClassOf(10, 1)).toBe(true);
    expect(await fileSharedWithClassOf(10, 4)).toBe(false);
  });

  it("lets the sharer or the teacher remove a share, and nobody else", async () => {
    await shareFileWithClass(2, 10, classId);
    await shareNoteWithClass(2, 20, classId);
    expect(await unshareFromClass("file", 3, 10, classId)).toBe(false);
    expect(await unshareFromClass("file", 1, 10, classId)).toBe(true);
    expect(await unshareFromClass("note", 2, 20, classId)).toBe(true);
    expect(count("class_file_shares") + count("class_note_shares")).toBe(0);
  });

  it("removes a learner's shares when they leave or are removed, and everything when the class is deleted", async () => {
    addFile(13, 3);
    await shareFileWithClass(2, 10, classId);
    await shareNoteWithClass(2, 20, classId);
    await shareFileWithClass(3, 13, classId);
    await shareFileWithClass(1, 11, classId);
    await leaveClass(2, classId);
    expect((await classSpace(3, classId))?.files.map((file) => file.id).sort()).toEqual([11, 13]);
    expect(count("class_note_shares")).toBe(0);
    await removeClassMember(1, classId, 3);
    expect((await classSpace(1, classId))?.files.map((file) => file.id)).toEqual([11]);
    await deleteClass(1, classId);
    expect(count("class_file_shares")).toBe(0);
  });

  it("drops a share when the file or note is deleted, and caps the shares a class holds", async () => {
    await shareFileWithClass(2, 10, classId);
    await shareNoteWithClass(2, 20, classId);
    state.db!.prepare("DELETE FROM files WHERE id = 10").run();
    state.db!.prepare("DELETE FROM notes WHERE id = 20").run();
    expect(count("class_file_shares") + count("class_note_shares")).toBe(0);

    const insertNote = state.db!.prepare("INSERT INTO notes (user_id,lesson_id,body,updated_at) VALUES (1,?,?,?)");
    const share = state.db!.prepare("INSERT INTO class_note_shares (class_id,note_id,shared_by,created_at) VALUES (?,?,1,?)");
    for (let index = 0; index < MAX_CLASS_NOTE_SHARES; index += 1) {
      const id = Number(insertNote.run(`lesson-${index}`, "x", now).lastInsertRowid);
      share.run(classId, id, now);
    }
    addNote(9000, 2, "module:basics");
    expect(await shareNoteWithClass(2, 9000, classId)).toEqual({ ok: false, error: "full" });
  });
});
