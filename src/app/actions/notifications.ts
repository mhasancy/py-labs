"use server";

import { revalidatePath } from "next/cache";
import { currentUser, requireAdmin } from "@/lib/session";
import {
  createNotification,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  dismissNotification,
  dismissAllNotifications,
  adminDeleteNotification,
  getUserById,
  getUserByUsername,
  getUnreadNotificationCount,
  getUserNotifications,
  type NotificationItem,
} from "@/lib/queries";

export type ActionResult = {
  ok: boolean;
  error?: string;
  count?: number;
};

/**
 * Marks a single notification as read for the current user.
 */
export async function markNotificationReadAction(
  notificationId: number,
): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Unauthenticated" };

  try {
    await markNotificationAsRead(user.id, notificationId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to mark as read" };
  }
}

/**
 * Marks all notifications visible to the current user as read.
 */
export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Unauthenticated" };

  try {
    await markAllNotificationsAsRead(user.id);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to mark all as read" };
  }
}

/**
 * Dismisses/clears a single notification for the current user.
 */
export async function clearNotificationAction(
  notificationId: number,
): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Unauthenticated" };

  try {
    await dismissNotification(user.id, notificationId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to clear notification" };
  }
}

/**
 * Clears all notifications for the current user.
 */
export async function clearAllNotificationsAction(): Promise<ActionResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "Unauthenticated" };

  try {
    await dismissAllNotifications(user.id);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to clear all notifications" };
  }
}

/**
 * Admin: Send a broadcast notification to all users or a specific user.
 */
export async function adminSendNotificationAction(
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const title = (formData.get("title") as string)?.trim();
  const message = (formData.get("message") as string)?.trim();
  const link = (formData.get("link") as string)?.trim() || null;
  const type = (formData.get("type") as string)?.trim() || "info";
  const targetType = formData.get("targetType") as string;
  const targetUsernameRaw = (
    (formData.get("targetUsername") as string) ||
    (formData.get("targetUserId") as string)
  )?.trim();

  if (!title) return { ok: false, error: "Title is required." };
  if (!message) return { ok: false, error: "Message is required." };

  let targetUserId: number | null = null;
  if (targetType === "specific") {
    if (!targetUsernameRaw) {
      return { ok: false, error: "Target learner username is required." };
    }
    const cleanUsername = targetUsernameRaw.replace(/^@/, "").toLowerCase();
    const targetUser = await getUserByUsername(cleanUsername);
    if (!targetUser) {
      const parsedId = Number(targetUsernameRaw);
      const userById = !isNaN(parsedId) && parsedId > 0 ? await getUserById(parsedId) : null;
      if (!userById) {
        return { ok: false, error: `No active learner found with username "@${cleanUsername}".` };
      }
      targetUserId = userById.id;
    } else {
      targetUserId = targetUser.id;
    }
  }

  try {
    await createNotification({
      userId: targetUserId,
      title,
      message,
      link,
      type,
    });

    revalidatePath("/admin/notifications");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send notification" };
  }
}

/**
 * Admin: Send a solution/reply directly to a user who submitted feedback.
 */
export async function adminSendFeedbackSolutionAction(
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const targetUserIdRaw = formData.get("userId") as string;
  const feedbackMessage = (formData.get("feedbackMessage") as string)?.trim();
  const solutionMessage = (formData.get("solutionMessage") as string)?.trim();
  const link = (formData.get("link") as string)?.trim() || "/dashboard";

  const userId = Number(targetUserIdRaw);
  if (!userId || isNaN(userId)) {
    return { ok: false, error: "This feedback was submitted by an anonymous visitor or has no valid user ID." };
  }

  if (!solutionMessage) {
    return { ok: false, error: "Solution message cannot be empty." };
  }

  const targetUser = await getUserById(userId);
  if (!targetUser) {
    return { ok: false, error: "Learner account not found." };
  }

  const previewIssue = feedbackMessage
    ? `Regarding your feedback: "${feedbackMessage.length > 50 ? feedbackMessage.slice(0, 47) + '...' : feedbackMessage}"`
    : "Feedback Solution";

  try {
    await createNotification({
      userId,
      title: "Update regarding your feedback",
      message: `${previewIssue}\n\n${solutionMessage}`,
      link,
      type: "feature",
    });

    revalidatePath("/admin/feedback");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to send solution notification" };
  }
}

/**
 * Admin: Delete a notification.
 */
export async function adminDeleteNotificationAction(
  id: number,
): Promise<ActionResult> {
  await requireAdmin();

  try {
    await adminDeleteNotification(id);
    revalidatePath("/admin/notifications");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to delete notification" };
  }
}

/**
 * Fetches the latest notifications and unread count for the current user in real time.
 */
export async function getLatestNotificationsAction(): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
}> {
  const user = await currentUser();
  if (!user) return { notifications: [], unreadCount: 0 };
  try {
    const [unreadCount, notifications] = await Promise.all([
      getUnreadNotificationCount(user.id),
      getUserNotifications(user.id, 20),
    ]);
    return { notifications, unreadCount };
  } catch {
    return { notifications: [], unreadCount: 0 };
  }
}
