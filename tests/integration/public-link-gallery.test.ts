// Admin-approved gallery of public links (migration 0050, plan T12), against real migrated SQLite.
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../../script/migrations";

const state = vi.hoisted(() => ({ db: undefined as Database.Database | undefined }));
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({
  getDb: async () => { throw new Error("not used"); },
  rawRun: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).run(...params).changes,
  rawGet: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).get(...params),
  rawAll: async (sql: string, ...params: unknown[]) => state.db!.prepare(sql).all(...params),
}));
import {
  activePublicLinkForFile,
  listActivePublicLinksForOwner,
  listGallery,
  listGalleryQueue,
  requestGallery,
  revokePublicCodeLinks,
  setGalleryState,
  withdrawGallery,
} from "../../src/db/queries/files";
import { GALLERY_MAX, cleanGalleryTitle } from "../../src/lib/public-links";

const now = Date.now();
const addUser = (id: number) =>
  state.db!.prepare("INSERT INTO users (id,email,username,name,password_hash,created_at) VALUES (?,?,?,?,?,?)")
    .run(id, `u${id}@example.test`, `user${id}`, `Learner ${id}`, "hash", now);
const addFile = (id: number, userId: number, name = `prog${id}.py`, size = 100) =>
  state.db!.prepare("INSERT INTO files (id,user_id,name,mime_type,size,storage_key,created_at) VALUES (?,?,?,?,?,?,?)")
    .run(id, userId, name, "text/x-python", size, `key-${id}`, now);
const linkId = (n: number) => `L${String(n).padStart(21, "0")}`;
const addLink = (n: number, fileId: number, userId: number) =>
  state.db!.prepare("INSERT INTO public_code_links (id,file_id,user_id,created_at) VALUES (?,?,?,?)").run(linkId(n), fileId, userId, now);

beforeEach(() => {
  state.db = new Database(":memory:");
  state.db.pragma("foreign_keys = ON");
  applyLocalMigrations(state.db);
  addUser(1);
  addUser(2);
  addFile(10, 1);
  addLink(1, 10, 1);
});
afterEach(() => { state.db?.close(); });

describe("public link gallery", () => {
  it("lists nothing until the administrator approves the version they read", async () => {
    expect(await requestGallery(2, linkId(1), "Not mine")).toBeNull();
    expect(await requestGallery(1, linkId(1), "Times table quiz")).toEqual({ state: "requested", title: "Times table quiz", current: false });
    expect(await listGallery(60)).toEqual([]);
    expect(await setGalleryState(linkId(1), "approved", 2)).toBe(false);
    expect(await setGalleryState(linkId(1), "approved", 1)).toBe(true);
    expect(await listGallery(60)).toEqual([{ id: linkId(1), title: "Times table quiz", size: 100 }]);
    expect((await activePublicLinkForFile(10))?.gallery).toEqual({ state: "approved", title: "Times table quiz", current: true });
  });

  it("never returns a name or username", async () => {
    await requestGallery(1, linkId(1), "Quiz");
    await setGalleryState(linkId(1), "approved", 1);
    const [item] = await listGallery(60);
    expect(Object.keys(item).sort()).toEqual(["id", "size", "title"]);
    expect(JSON.stringify(await listGallery(60))).not.toMatch(/Learner|user1/);
  });

  it("drops a program at once when it is edited, revoked, quarantined or its owner leaves", async () => {
    await requestGallery(1, linkId(1), "Quiz");
    await setGalleryState(linkId(1), "approved", 1);
    state.db!.prepare("UPDATE files SET version = 2 WHERE id = 10").run();
    expect(await listGallery(60)).toEqual([]);
    expect((await listActivePublicLinksForOwner(1))[0].gallery.current).toBe(false);
    expect((await listGalleryQueue())[0]).toMatchObject({ state: "approved", current: false, fileVersion: 2 });
    state.db!.prepare("UPDATE files SET version = 1 WHERE id = 10").run();
    expect(await listGallery(60)).toHaveLength(1);
    state.db!.prepare("UPDATE files SET quarantined = 1 WHERE id = 10").run();
    expect(await listGallery(60)).toEqual([]);
    state.db!.prepare("UPDATE files SET quarantined = 0 WHERE id = 10").run();
    state.db!.prepare("UPDATE users SET active = 0 WHERE id = 1").run();
    expect(await listGallery(60)).toEqual([]);
    state.db!.prepare("UPDATE users SET active = 1 WHERE id = 1").run();
    await revokePublicCodeLinks(10, 1);
    expect(await listGallery(60)).toEqual([]);
    expect(await listGalleryQueue()).toEqual([]);
  });

  it("rejects, withdraws and lets the owner ask again", async () => {
    await requestGallery(1, linkId(1), "Quiz");
    expect(await setGalleryState(linkId(1), "rejected")).toBe(true);
    expect(await setGalleryState(linkId(1), "approved", 1)).toBe(false);
    expect(await listGallery(60)).toEqual([]);
    await requestGallery(1, linkId(1), "Better quiz");
    await setGalleryState(linkId(1), "approved", 1);
    expect(await withdrawGallery(2, linkId(1))).toBe(false);
    expect(await withdrawGallery(1, linkId(1))).toBe(true);
    expect(await listGallery(60)).toEqual([]);
    expect((await activePublicLinkForFile(10))?.gallery).toEqual({ state: null, title: null, current: false });
  });

  it("holds at most GALLERY_MAX programs and only Python files", async () => {
    for (let n = 2; n <= GALLERY_MAX + 5; n++) {
      addFile(100 + n, 2, n === 2 ? "notes.txt" : `p${n}.py`);
      addLink(n, 100 + n, 2);
      await requestGallery(2, linkId(n), `Program ${n}`);
      await setGalleryState(linkId(n), "approved", 1);
    }
    const items = await listGallery(500);
    expect(items).toHaveLength(GALLERY_MAX);
    expect(items.some((item) => item.id === linkId(2))).toBe(false);
  });

  it("refuses a title the table would refuse", () => {
    expect(cleanGalleryTitle("  Times   table  ")).toBe("Times table");
    expect(cleanGalleryTitle("   ")).toBeNull();
    expect(cleanGalleryTitle("x".repeat(81))).toBeNull();
    expect(cleanGalleryTitle(42)).toBeNull();
  });
});
