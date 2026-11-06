import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { applyLocalMigrations } from "../script/migrations";

vi.mock("server-only", () => ({}));
const directory = mkdtempSync(join(tmpdir(), "pylabs-notification-cost-"));
process.env.PYLABS_DB = join(directory, "test.db");
let sqlite: Database.Database;
let client: typeof import("@/db/client");
let queries: typeof import("@/db/queries/notifications");
const stamp = 1_800_000_000_000;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);
  client = await import("@/db/client");
  queries = await import("@/db/queries/notifications");
  const user = sqlite.prepare("INSERT INTO users(id,email,name,password_hash,created_at) VALUES(?,?,'Notification fixture','',?)");
  user.run(1, "feed-one@example.invalid", stamp);
  user.run(2, "feed-two@example.invalid", stamp);
  const insert = sqlite.prepare("INSERT INTO notifications(id,user_id,title,message,created_at) VALUES(?,?,?,'Fixture',?)");
  sqlite.transaction(() => {
    for (let id = 1; id <= 3000; id++) {
      const recipient = id % 3 === 0 ? null : id % 3;
      // Repeated timestamps exercise the stable id tie-break across both ranges.
      insert.run(id, recipient, `Message ${id}`, stamp + Math.floor(id / 12));
    }
  })();
});

beforeEach(() => {
  sqlite.prepare("DELETE FROM notification_reads").run();
  sqlite.prepare("DELETE FROM notification_dismissals").run();
});

afterAll(() => {
  client.closeLocalDb();
  sqlite.close();
  rmSync(directory, { recursive: true, force: true });
});

function expectedIds(userId: number, limit: number): number[] {
  return (sqlite.prepare(`SELECT n.id FROM notifications n
    WHERE (n.user_id IS NULL OR n.user_id=?) AND NOT EXISTS(
      SELECT 1 FROM notification_dismissals d WHERE d.notification_id=n.id AND d.user_id=?)
    ORDER BY n.created_at DESC,n.id DESC LIMIT ?`).all(userId, userId, limit) as Array<{ id: number }>).map(row => row.id);
}

describe("bounded notification merge", () => {
  it("merges broadcasts and owned messages in exact stable order without leaking other recipients", async () => {
    const feed = await queries.getUserNotificationFeed(1, 20);
    expect(feed.notifications.map(row => row.id)).toEqual(expectedIds(1, 20));
    expect(feed.notifications.every(row => row.userId === null || row.userId === 1)).toBe(true);
    expect(feed.notifications.some(row => row.userId === null)).toBe(true);
    expect(feed.notifications.some(row => row.userId === 1)).toBe(true);
    // Exact badge cardinality remains independent of the bounded preview.
    expect(feed.unreadCount).toBe(2000);
  });

  it("filters dismissals before each range limit so an old visible message can fill the preview", async () => {
    const hidden = expectedIds(1, 80);
    const dismiss = sqlite.prepare("INSERT INTO notification_dismissals(notification_id,user_id,dismissed_at) VALUES(?,1,?)");
    sqlite.transaction(() => { for (const id of hidden) dismiss.run(id, stamp); })();
    const feed = await queries.getUserNotificationFeed(1, 20);
    expect(feed.notifications).toHaveLength(20);
    expect(feed.notifications.map(row => row.id)).toEqual(expectedIds(1, 20));
    expect(feed.notifications.every(row => !hidden.includes(row.id))).toBe(true);
    expect(feed.unreadCount).toBe(1920);
  });

  it("joins only the current user's receipt state and preserves another user's visibility", async () => {
    const broadcast = 3000;
    sqlite.prepare("INSERT INTO notification_reads(notification_id,user_id,read_at) VALUES(?,1,?)").run(broadcast, stamp);
    sqlite.prepare("INSERT INTO notification_dismissals(notification_id,user_id,dismissed_at) VALUES(?,2,?)").run(broadcast, stamp);
    const own = await queries.getUserNotifications(1, 20);
    expect(own.find(row => row.id === broadcast)?.isRead).toBe(true);
    const other = await queries.getUserNotifications(2, 20);
    expect(other.some(row => row.id === broadcast)).toBe(false);
    expect(other.every(row => !row.isRead)).toBe(true);
    expect(await queries.getUnreadNotificationCount(1)).toBe(1999);
  });

  it("clamps callers to a finite preview size", async () => {
    expect(await queries.getUserNotifications(1, 1000)).toHaveLength(100);
    expect(await queries.getUserNotifications(1, Number.NaN)).toHaveLength(30);
    expect(await queries.getUserNotifications(1, 0)).toHaveLength(1);
  });

  it("uses two ordered recipient index searches instead of the historical multi-index OR sort", async () => {
    const spy = vi.spyOn(client, "rawAll");
    try {
      await queries.getUserNotifications(1, 20);
      const call = spy.mock.calls.find(([sql]) => sql.includes("WITH candidates AS"));
      expect(call).toBeDefined();
      const [sql, ...params] = call!;
      const plan = sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params) as Array<{ detail: string }>;
      const searches = plan.filter(row => row.detail.includes("SEARCH n USING INDEX notifications_user_created_idx"));
      expect(searches).toHaveLength(2);
      expect(plan.some(row => row.detail.includes("MULTI-INDEX OR"))).toBe(false);
      // Merge/sort work is limited to at most two previews; this does not claim
      // that counting all unread or skipping many dismissals is constant cost.
      expect(await queries.getUserNotifications(1, 20)).toHaveLength(20);
    } finally {
      spy.mockRestore();
    }
  });
});
