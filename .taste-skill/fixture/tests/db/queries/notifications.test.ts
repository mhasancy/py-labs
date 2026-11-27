import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("notifications");
const notifications = await import("@/db/queries/notifications");
afterAll(() => fixture.close());

describe("notification domain receipt isolation", () => {
  it("publishes only broadcasts to guests and includes targeted fields only for their owner", async () => {
    const broadcast = await notifications.createNotification({ title: "Public", message: "Hello", version: "v-domain-notify" });
    const personal = await notifications.createNotification({ userId: 1, title: "Private", message: "Owner only", link: "/account", type: "warning" });
    const publicFeed = await notifications.getPublicNotifications();
    expect(publicFeed.map((item) => item.id)).toEqual([broadcast]);
    expect(publicFeed[0].isRead).toBe(false);
    expect((await notifications.getUserNotifications(1)).map((item) => item.id).sort()).toEqual([broadcast, personal].sort());
    expect((await notifications.getUserNotifications(2)).map((item) => item.id)).toEqual([broadcast]);
    await notifications.markNotificationAsRead(2, personal);
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM notification_reads WHERE notification_id=?").get(personal)).toEqual({ n: 0 });
  });
  it("uses the generated ID to break same-millisecond feed ordering ties", async () => {
    const first = await notifications.createNotification({ userId: 6, title: "First", message: "First" });
    const second = await notifications.createNotification({ userId: 6, title: "Second", message: "Second" });
    const tied = Date.now() + 1000;
    fixture.sqlite.prepare("UPDATE notifications SET created_at=? WHERE id IN (?,?)").run(tied, first, second);
    expect((await notifications.getUserNotifications(6, 2)).map((item) => item.id)).toEqual([second, first]);
    await notifications.adminDeleteNotification(first);
    await notifications.adminDeleteNotification(second);
  });
  it("marks a receipt idempotently and separates total unread count from pagination", async () => {
    const personal = (await notifications.getUserNotifications(1)).find((item) => item.userId === 1)!;
    await notifications.markNotificationAsRead(1, personal.id);
    await notifications.markNotificationAsRead(1, personal.id);
    expect((await notifications.getUserNotifications(1)).find((item) => item.id === personal.id)?.isRead).toBe(true);
    expect(await notifications.getUnreadNotificationCount(1)).toBe(1);
    expect((await notifications.getUserNotificationFeed(1, 1)).notifications).toHaveLength(1);
    expect((await notifications.adminListNotifications()).find((item) => item.id === personal.id)).toMatchObject({ targetUsername: "learner1", readCount: 1 });
  });
  it("bulk read and dismissal preserve another recipient's feed", async () => {
    await notifications.markAllNotificationsAsRead(1);
    expect(await notifications.getUnreadNotificationCount(1)).toBe(0);
    expect(await notifications.getUnreadNotificationCount(2)).toBe(1);
    await notifications.dismissAllNotifications(1);
    expect(await notifications.getUserNotifications(1)).toEqual([]);
    expect(await notifications.getUserNotifications(2)).toHaveLength(1);
    const broadcast = (await notifications.getPublicNotifications())[0];
    await notifications.dismissNotification(2, broadcast.id);
    await notifications.dismissNotification(2, broadcast.id);
    expect(await notifications.getUserNotifications(2)).toEqual([]);
    expect(await notifications.getPublicNotifications()).toHaveLength(1);
  });
  it("deletes notices and receipts together and inserts a release once", async () => {
    for (const item of await notifications.adminListNotifications()) await notifications.adminDeleteNotification(item.id);
    expect(await notifications.adminListNotifications()).toEqual([]);
    expect(fixture.sqlite.prepare("SELECT COUNT(*) n FROM notification_reads").get()).toEqual({ n: 0 });
    const entry = { version: "v-domain-release", title: "Release", summary: "New features" };
    expect(await notifications.ensureVersionNotification(entry)).toBe(true);
    expect(await notifications.ensureVersionNotification(entry)).toBe(false);
    expect(await notifications.getPublicNotifications()).toHaveLength(1);
  });
});
