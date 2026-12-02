"use server";

import { revalidatePath } from "next/cache";
import { currentUser, requireAdmin, requireRecentAuthentication } from "@/lib/session";
import { createNotification, markNotificationAsRead, markAllNotificationsAsRead, dismissNotification, dismissAllNotifications, adminDeleteNotification, getUserNotificationFeed, type NotificationItem } from "@/db/queries/notifications";
import { getUserById, getUserByUsername } from "@/db/queries/users";
import { notificationIdSchema, notificationMessageSchema, safeNotificationLink } from "@/lib/notification-validation";
import { enforceRateLimit } from "@/lib/rate-limit";

export type ActionResult = { ok: boolean; error?: string; count?: number };
const failed = (): ActionResult => ({ ok: false, error: "The notification could not be updated. Please try again." });

async function mutateOwnNotification(kind: "read" | "dismiss" | "read-all" | "dismiss-all", id?: number): Promise<ActionResult> {
  try {
    const user = await currentUser();
    if (!user) return { ok: false, error: "Please sign in again." };
    if (!await enforceRateLimit("notifications", String(user.id))) {
      return { ok: false, error: "Too many notification updates. Please try again later." };
    }
    if ((kind === "read" || kind === "dismiss") && !notificationIdSchema.safeParse(id).success) return failed();
    if (kind === "read") await markNotificationAsRead(user.id, id!);
    else if (kind === "dismiss") await dismissNotification(user.id, id!);
    else if (kind === "read-all") await markAllNotificationsAsRead(user.id);
    else await dismissAllNotifications(user.id);
    // No layout revalidation: it would re-render the whole current page in this
    // response. The bell and the notifications page update their own state and
    // tell the header and other tabs over the "pylabs_notifications" channel.
    return { ok: true };
  } catch {
    console.warn(JSON.stringify({ event: "notification_mutation_failed", kind }));
    return failed();
  }
}

export async function markNotificationReadAction(notificationId: number): Promise<ActionResult> { return mutateOwnNotification("read", notificationId); }
export async function markAllNotificationsReadAction(): Promise<ActionResult> { return mutateOwnNotification("read-all"); }
export async function clearNotificationAction(notificationId: number): Promise<ActionResult> { return mutateOwnNotification("dismiss", notificationId); }
export async function clearAllNotificationsAction(): Promise<ActionResult> { return mutateOwnNotification("dismiss-all"); }

export async function adminSendNotificationAction(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await requireRecentAuthentication();
    if (!await enforceRateLimit("admin", String(admin.id))) {
      return { ok: false, error: "Too many admin updates. Please try again later." };
    }
    if (!(formData instanceof FormData)) return failed();
    const parsed = notificationMessageSchema.safeParse({ title: formData.get("title"), message: formData.get("message"), type: formData.get("type") || "info", targetType: formData.get("targetType") || "all", targetUsername: formData.get("targetUsername") || formData.get("targetUserId") || "" });
    if (!parsed.success) return { ok: false, error: "Provide a title under 120 characters, a message under 4,000 characters and a valid recipient and type." };
    const { title, message, type, targetType, targetUsername } = parsed.data;
    const link = safeNotificationLink(formData.get("link"));
    let userId: number | null = null;
    if (targetType === "specific") {
      const clean = targetUsername.replace(/^@/, "").toLowerCase();
      const target = await getUserByUsername(clean) ?? (notificationIdSchema.safeParse(Number(targetUsername)).success ? await getUserById(Number(targetUsername)) : null);
      if (!target?.active) return { ok: false, error: "The target learner is unavailable." };
      userId = target.id;
    }
    await createNotification({ userId, title, message, link, type });
    revalidatePath("/admin/notifications"); revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    console.warn(JSON.stringify({ event: "notification_send_failed" }));
    return failed();
  }
}

export async function adminSendFeedbackSolutionAction(formData: FormData): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await requireRecentAuthentication();
    if (!await enforceRateLimit("admin", String(admin.id))) {
      return { ok: false, error: "Too many admin updates. Please try again later." };
    }
    if (!(formData instanceof FormData)) return failed();
    const userId = notificationIdSchema.safeParse(Number(formData.get("userId")));
    const solution = formData.get("solutionMessage");
    const feedback = formData.get("feedbackMessage");
    if (!userId.success || typeof solution !== "string" || !solution.trim() || solution.length > 3000 || (feedback !== null && (typeof feedback !== "string" || feedback.length > 2000))) return { ok: false, error: "Provide a valid recipient and a reply under 3,000 characters." };
    const target = await getUserById(userId.data);
    if (!target?.active) return { ok: false, error: "The target learner is unavailable." };
    const link = safeNotificationLink(formData.get("link")) ?? null;
    const preview = typeof feedback === "string" ? feedback.trim().slice(0, 50) : "";
    await createNotification({ userId: userId.data, title: "Update regarding your feedback", message: `${preview ? `Regarding your feedback: "${preview}"\n\n` : ""}${solution.trim()}`, link, type: "feedback_reply" });
    revalidatePath("/admin/feedback"); revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    console.warn(JSON.stringify({ event: "feedback_reply_failed" }));
    return failed();
  }
}

export async function adminDeleteNotificationAction(id: number): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();
    await requireRecentAuthentication();
    if (!await enforceRateLimit("admin", String(admin.id))) {
      return { ok: false, error: "Too many admin updates. Please try again later." };
    }
    if (!notificationIdSchema.safeParse(id).success) return failed();
    await adminDeleteNotification(id);
    revalidatePath("/admin/notifications"); revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    console.warn(JSON.stringify({ event: "notification_delete_failed" }));
    return failed();
  }
}

export async function getLatestNotificationsAction(): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
  const user = await currentUser();
  if (!user) return { notifications: [], unreadCount: 0 };
  try { return await getUserNotificationFeed(user.id, 20); }
  catch {
    console.warn(JSON.stringify({ event: "notification_refresh_failed" }));
    throw new Error("Notifications could not be refreshed.");
  }
}
