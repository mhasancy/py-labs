import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, beforeAll, vi } from "vite-plus/test";
import Database from "better-sqlite3";
import { applyLocalMigrations } from "../script/migrations";
import { APP_VERSION, CHANGELOG, getVersionDetails } from "../src/lib/version";

// Set environment for test DB
process.env.PYLABS_DB = join(
  mkdtempSync(join(tmpdir(), "pylabs-notifications-")),
  "test.db",
);
vi.mock("server-only", () => ({}));

// Mock requireAdmin & currentUser
const testUser = { id: 101, name: "Learner One", email: "learner1@mahadi.net", role: "learner" };
const adminUser = { id: 1, name: "Admin Test", email: "admin@mahadi.net", role: "admin" };

vi.mock("@/lib/session", () => ({
  currentUser: vi.fn(async () => testUser),
  requireAdmin: vi.fn(async () => adminUser),
  requireRecentAuthentication: vi.fn(async () => {}),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let queries: typeof import("@/lib/queries");
let notificationActions: typeof import("@/app/actions/notifications");
let sqlite: Database.Database;

beforeAll(async () => {
  sqlite = new Database(process.env.PYLABS_DB);
  applyLocalMigrations(sqlite);

  // Insert test users
  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(adminUser.id, adminUser.email, "admin", adminUser.name, "admin", now);

  sqlite
    .prepare(
      `INSERT INTO users (id, email, username, name, password_hash, role, active, created_at)
       VALUES (?, ?, ?, ?, 'hash', ?, 1, ?)`,
    )
    .run(testUser.id, testUser.email, "learner1", testUser.name, "learner", now);

  queries = await import("@/lib/queries");
  notificationActions = await import("@/app/actions/notifications");
});

describe("Version & Changelog Engine", () => {
  it("exports valid application version string", () => {
    expect(APP_VERSION).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(CHANGELOG.length).toBeGreaterThan(0);
  });

  it("retrieves details for specific versions", () => {
    const details = getVersionDetails(APP_VERSION);
    expect(details).toBeDefined();
    expect(details?.features.length).toBeGreaterThan(0);
  });
});

describe("Notifications System", () => {
  it("initial unread count is 0", async () => {
    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(0);
  });

  it("creates a broadcast notification and increments unread count to 1", async () => {
    await queries.createNotification({
      userId: null,
      title: "Welcome to PyLabs v1.2.0",
      message: "Check out the new features and release notes.",
      link: "/logs",
      type: "update",
    });

    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(1);

    const list = await queries.getUserNotifications(testUser.id);
    expect(list.length).toBe(1);
    expect(list[0].title).toBe("Welcome to PyLabs v1.2.0");
    expect(list[0].isRead).toBe(false);
  });

  it("creates a targeted notification for this specific learner and count becomes 2", async () => {
    await queries.createNotification({
      userId: testUser.id,
      title: "Feedback Solution",
      message: "We resolved the issue you reported!",
      link: "/dashboard",
      type: "feature",
    });

    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(2);

    const list = await queries.getUserNotifications(testUser.id);
    expect(list.length).toBe(2);
  });

  it("marks a single notification as read and count decrements to 1", async () => {
    const list = await queries.getUserNotifications(testUser.id);
    const firstNotification = list[0];

    const res = await notificationActions.markNotificationReadAction(firstNotification.id);
    expect(res.ok).toBe(true);

    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(1);

    const updatedList = await queries.getUserNotifications(testUser.id);
    const readItem = updatedList.find((n) => n.id === firstNotification.id);
    expect(readItem?.isRead).toBe(true);
  });

  it("marks all notifications as read and count becomes 0", async () => {
    const res = await notificationActions.markAllNotificationsReadAction();
    expect(res.ok).toBe(true);

    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(0);

    const list = await queries.getUserNotifications(testUser.id);
    expect(list.every((n) => n.isRead)).toBe(true);
  });

  it("sends feedback solution from admin action", async () => {
    const formData = new FormData();
    formData.set("userId", String(testUser.id));
    formData.set("feedbackMessage", "having issue while creating account");
    formData.set("solutionMessage", "Account creation issue is fixed! Please sign in.");
    formData.set("link", "/signin");

    const res = await notificationActions.adminSendFeedbackSolutionAction(formData);
    expect(res.ok).toBe(true);

    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(1);

    const list = await queries.getUserNotifications(testUser.id);
    expect(list[0].title).toBe("Update regarding your feedback");
    expect(list[0].message).toContain("Account creation issue is fixed!");
  });

  it("clears a single notification and hides it from the feed", async () => {
    const listBefore = await queries.getUserNotifications(testUser.id);
    expect(listBefore.length).toBeGreaterThan(0);
    const itemToClear = listBefore[0];

    const res = await notificationActions.clearNotificationAction(itemToClear.id);
    expect(res.ok).toBe(true);

    const listAfter = await queries.getUserNotifications(testUser.id);
    expect(listAfter.find((n) => n.id === itemToClear.id)).toBeUndefined();
    expect(listAfter.length).toBe(listBefore.length - 1);
  });

  it("clears all notifications and makes list empty and count 0", async () => {
    await queries.createNotification({
      userId: testUser.id,
      title: "Another Notification",
      message: "Testing clear all",
      type: "info",
    });

    const listBefore = await queries.getUserNotifications(testUser.id);
    expect(listBefore.length).toBeGreaterThan(0);

    const res = await notificationActions.clearAllNotificationsAction();
    expect(res.ok).toBe(true);

    const listAfter = await queries.getUserNotifications(testUser.id);
    expect(listAfter.length).toBe(0);

    const count = await queries.getUnreadNotificationCount(testUser.id);
    expect(count).toBe(0);
  });

  it("fetches public notifications for guest visitors", async () => {
    // Insert a public notification
    await queries.createNotification({
      userId: null,
      title: "Public System Update",
      message: "Version 1.2.0 is now live for all visitors.",
      type: "update",
      version: "v1.2.0",
      link: "/logs",
    });

    const publicList = await queries.getPublicNotifications();
    expect(publicList.length).toBeGreaterThan(0);
    const pub = publicList.find((n) => n.title === "Public System Update");
    expect(pub).toBeDefined();
    expect(pub?.userId).toBeNull();
    expect(pub?.version).toBe("v1.2.0");
    expect(pub?.link).toBe("/logs");
  });

  it("getUserNotificationFeed returns both notifications and accurate unread count in a single call", async () => {
    await queries.createNotification({
      userId: testUser.id,
      title: "Feed Test Notification",
      message: "Testing unified feed query",
      type: "info",
    });

    const expectedUnread = await queries.getUnreadNotificationCount(testUser.id);
    const feed = await queries.getUserNotificationFeed(testUser.id);
    expect(feed.notifications.length).toBeGreaterThan(0);
    expect(feed.unreadCount).toBe(expectedUnread);
    expect(feed.notifications[0].title).toBe("Feed Test Notification");
  });

  it("applies notifications_version_unique index to prevent duplicate version broadcasts", () => {
    const indexes = sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'notifications_version_unique'",
      )
      .all() as Array<{ name: string }>;
    expect(indexes.length).toBe(1);
  });
});

