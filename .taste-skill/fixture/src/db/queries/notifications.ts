/** Server-only notifications data access. See docs/ARCHITECTURE.md for consistency boundaries. */
import "server-only";
import { cache } from "react";
import { rawAll, rawGet, rawBatch, rawRun, getDb } from "@/db/client";
import { notifications } from "@/db/schema";
import { recordNotificationView, recordXpEvent } from "@/lib/xp/service";
import { XP_VALUES } from "@/lib/xp/contracts";

/* ----------------------------------------------------------- notifications */

export type NotificationItem = {
  id: number;
  userId: number | null;
  title: string;
  message: string;
  link: string | null;
  type: string;
  version: string | null;
  createdAt: number;
  isRead: boolean;
};

const getUserNotificationsCached = cache(
  async (userId: number, limit: number): Promise<NotificationItem[]> => {
    const rows = await rawAll<{
      id: number;
      user_id: number | null;
      title: string;
      message: string;
      link: string | null;
      type: string;
      version: string | null;
      created_at: number;
      read_at: number | null;
    }>(
      `WITH candidates AS (
         SELECT * FROM (
           SELECT n.id, n.user_id, n.title, n.message, n.link, n.type, n.version, n.created_at
           FROM notifications n WHERE n.user_id IS NULL
             AND NOT EXISTS (SELECT 1 FROM notification_dismissals nd
               WHERE nd.notification_id=n.id AND nd.user_id=?)
           ORDER BY n.created_at DESC,n.id DESC LIMIT ?
         )
         UNION ALL
         SELECT * FROM (
           SELECT n.id, n.user_id, n.title, n.message, n.link, n.type, n.version, n.created_at
           FROM notifications n WHERE n.user_id=?
             AND NOT EXISTS (SELECT 1 FROM notification_dismissals nd
               WHERE nd.notification_id=n.id AND nd.user_id=?)
           ORDER BY n.created_at DESC,n.id DESC LIMIT ?
         )
       ), visible AS (
         SELECT * FROM candidates ORDER BY created_at DESC,id DESC LIMIT ?
       )
       SELECT n.id, n.user_id, n.title, n.message, n.link, n.type, n.version, n.created_at, nr.read_at
       FROM visible n
       LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = ?
       ORDER BY n.created_at DESC, n.id DESC`,
      userId,
      limit,
      userId,
      userId,
      limit,
      limit,
      userId,
    );

    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      message: r.message,
      link: r.link,
      type: r.type,
      version: r.version,
      createdAt: r.created_at,
      isRead: r.read_at !== null,
    }));
  },
);

/**
 * Returns notifications visible to the given user (global broadcast or targeted to user),
 * joined with their read state. (Cached per request).
 */
export async function getUserNotifications(
  userId: number,
  limit = 30,
): Promise<NotificationItem[]> {
  // Two disjoint, independently ordered index ranges avoid sorting every
  // historical notification on each navigation. Dismissed candidates can still
  // require extra reads; LIMIT bounds the merge, not the entire read bill.
  const boundedLimit = Math.min(100, Math.max(1, Math.trunc(Number.isFinite(limit) ? limit : 30)));
  return getUserNotificationsCached(userId, boundedLimit);
}

/**
 * The unread badge counts every visible notification, including older pages.
 */
export async function getUserNotificationFeed(
  userId: number,
  limit = 20,
): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
  const [notifications, unreadCount] = await Promise.all([
    getUserNotifications(userId, Math.min(100, Math.max(1, Math.trunc(limit)))),
    getUnreadNotificationCount(userId),
  ]);
  return { notifications, unreadCount };
}

/**
 * Fetches broadcast / public notifications for visitors who are not signed in.
 */
export async function getPublicNotifications(
  limit = 50,
): Promise<NotificationItem[]> {
  const rows = await rawAll<{
    id: number;
    user_id: number | null;
    title: string;
    message: string;
    link: string | null;
    type: string;
    version: string | null;
    created_at: number;
  }>(
    `SELECT id, user_id, title, message, link, type, version, created_at
     FROM notifications
     WHERE user_id IS NULL
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    limit,
  );

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    message: r.message,
    link: r.link,
    type: r.type,
    version: r.version,
    createdAt: r.created_at,
    isRead: false,
  }));
}

/**
 * Counts unread notifications for the user (for the badge: 1, 2, 3...).
 */
export async function getUnreadNotificationCount(userId: number): Promise<number> {
  const row = await rawGet<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM notifications n
     WHERE (n.user_id IS NULL OR n.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM notification_dismissals nd
         WHERE nd.notification_id = n.id AND nd.user_id = ?
       )
       AND NOT EXISTS (
         SELECT 1 FROM notification_reads nr
         WHERE nr.notification_id = n.id AND nr.user_id = ?
       )`,
    userId,
    userId,
    userId,
  );
  return row?.count ?? 0;
}

/**
 * Dismisses/clears a single notification from a user's feed.
 */
export async function dismissNotification(
  userId: number,
  notificationId: number,
): Promise<void> {
  const now = Date.now();
  await rawBatch([
    { sql: `INSERT INTO notification_dismissals (notification_id,user_id,dismissed_at)
       SELECT id,?,? FROM notifications WHERE id=? AND (user_id IS NULL OR user_id=?)
       ON CONFLICT(notification_id,user_id) DO NOTHING`, params: [userId,now,notificationId,userId] },
    { sql: `INSERT INTO notification_reads (notification_id,user_id,read_at)
       SELECT id,?,? FROM notifications WHERE id=? AND (user_id IS NULL OR user_id=?)
       ON CONFLICT(notification_id,user_id) DO NOTHING`, params: [userId,now,notificationId,userId] },
  ]);
}

/**
 * Dismisses/clears all notifications currently visible to a user.
 */
export async function dismissAllNotifications(userId: number): Promise<void> {
  const now = Date.now();
  await Promise.all([
    rawRun(
      `INSERT INTO notification_dismissals (notification_id, user_id, dismissed_at)
       SELECT n.id, ?, ?
       FROM notifications n
       WHERE (n.user_id IS NULL OR n.user_id = ?)
       ON CONFLICT(notification_id, user_id) DO NOTHING`,
      userId,
      now,
      userId,
    ),
    rawRun(
      `INSERT INTO notification_reads (notification_id, user_id, read_at)
       SELECT n.id, ?, ?
       FROM notifications n
       WHERE (n.user_id IS NULL OR n.user_id = ?)
       ON CONFLICT(notification_id, user_id) DO NOTHING`,
      userId,
      now,
      userId,
    ),
  ]);
}

/**
 * Marks a single notification as read for a user.
 */
export async function markNotificationAsRead(
  userId: number,
  notificationId: number,
): Promise<void> {
  const written = await rawRun(
    `INSERT INTO notification_reads (notification_id, user_id, read_at)
     SELECT id,?,? FROM notifications WHERE id=? AND (user_id IS NULL OR user_id=?)
     ON CONFLICT(notification_id, user_id) DO NOTHING`,
    userId,
    Date.now(),
    notificationId,
    userId,
  );
  if (written === 1) {
    await recordNotificationView(userId, notificationId);
  }
}

/**
 * Marks all notifications currently visible to the user as read.
 */
export async function markAllNotificationsAsRead(userId: number): Promise<void> {
  const stamp = Date.now();
  await rawRun(
    `INSERT INTO notification_reads (notification_id, user_id, read_at)
     SELECT n.id, ?, ?
     FROM notifications n
     WHERE (n.user_id IS NULL OR n.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM notification_reads nr
         WHERE nr.notification_id = n.id AND nr.user_id = ?
       )`,
    userId,
    stamp,
    userId,
    userId,
  );

  // One set-based XP claim instead of one write per notification. Only
  // never-claimed notifications insert, so totals match the old loop exactly
  // while repeat calls award nothing. Single reads keep per-row XP events.
  const claimed = await rawRun(
    `INSERT INTO user_notification_xp (user_id, notification_id, xp_awarded, created_at)
     SELECT ?, n.id, ?, ?
     FROM notifications n
     WHERE (n.user_id IS NULL OR n.user_id = ?)
       AND NOT EXISTS (
         SELECT 1 FROM user_notification_xp x
         WHERE x.notification_id = n.id AND x.user_id = ?
       )`,
    userId,
    XP_VALUES.NOTIFICATION_VIEW,
    stamp,
    userId,
    userId,
  );
  if (claimed > 0) {
    await recordXpEvent(userId, {
      amount: claimed * XP_VALUES.NOTIFICATION_VIEW,
      source: "notification",
      targetId: null,
      detail: `Marked ${claimed} notification${claimed === 1 ? "" : "s"} as read`,
    });
  }
}

/**
 * Creates a notification (broadcast if userId is null, or targeted to a specific user).
 */
export async function createNotification(input: {
  userId?: number | null;
  title: string;
  message: string;
  link?: string | null;
  type?: string;
  version?: string | null;
}): Promise<number> {
  const now = Date.now();
  const db = await getDb();
  const result = await db.insert(notifications).values({
    userId: input.userId ?? null,
    title: input.title,
    message: input.message,
    link: input.link ?? null,
    type: input.type ?? "info",
    version: input.version ?? null,
    createdAt: now,
  }).returning({ id: notifications.id }).get();
  return result.id;
}

/**
 * Admin: List all dispatched notifications with read counts.
 */
export async function adminListNotifications(limit = 100): Promise<
  Array<{
    id: number;
    userId: number | null;
    targetName: string | null;
    targetUsername: string | null;
    title: string;
    message: string;
    link: string | null;
    type: string;
    version: string | null;
    createdAt: number;
    readCount: number;
  }>
> {
  const rows = await rawAll<{
    id: number;
    user_id: number | null;
    target_name: string | null;
    target_username: string | null;
    title: string;
    message: string;
    link: string | null;
    type: string;
    version: string | null;
    created_at: number;
    read_count: number;
  }>(
    `SELECT n.id, n.user_id, u.name AS target_name, u.username AS target_username,
            n.title, n.message, n.link, n.type, n.version, n.created_at,
            (SELECT COUNT(*) FROM notification_reads nr WHERE nr.notification_id = n.id) AS read_count
     FROM notifications n
     LEFT JOIN users u ON u.id = n.user_id
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT ?`,
    limit,
  );

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    targetName: r.target_name,
    targetUsername: r.target_username,
    title: r.title,
    message: r.message,
    link: r.link,
    type: r.type,
    version: r.version,
    createdAt: r.created_at,
    readCount: r.read_count,
  }));
}

/**
 * Admin: Delete a notification.
 */
export async function adminDeleteNotification(id: number): Promise<void> {
  await rawRun(`DELETE FROM notifications WHERE id = ?`, id);
}

const verifiedVersionNotifications = new Set<string>();

/**
 * Ensures a broadcast notification exists for a released version.
 * If not already dispatched, creates a broadcast notification for all learners.
 */
export async function ensureVersionNotification(entry: {
  version: string;
  title: string;
  summary: string;
  type?: string;
}): Promise<boolean> {
  if (verifiedVersionNotifications.has(entry.version)) {
    return false;
  }

  const inserted = await rawGet<{ id: number }>(
    `INSERT INTO notifications(user_id,title,message,link,type,version,created_at)
     VALUES(NULL,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id`,
    `PyLabs ${entry.version}: ${entry.title}`, entry.summary, `/logs#${entry.version}`,
    "update", entry.version, Date.now(),
  );
  verifiedVersionNotifications.add(entry.version);
  return inserted !== undefined;
}
