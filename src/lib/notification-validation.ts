import { z } from "zod";
import { safeInternalDestination } from "@/lib/auth-navigation";

export const notificationIdSchema = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
export const notificationMessageSchema = z.object({
  title: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(4000),
  type: z.enum(["info", "update", "feature", "alert", "feedback_reply"]),
  targetType: z.enum(["all", "broadcast", "specific"]),
  targetUsername: z.string().trim().max(64),
});

export function safeNotificationLink(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > 2048 || /[\u0000-\u0020\\]/.test(value)) throw new Error("Invalid notification link");
  if (value.startsWith("/")) {
    const path = safeInternalDestination(value, "");
    if (!path) throw new Error("Invalid notification link");
    return path;
  }
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Invalid notification link");
  return url.href;
}

export { remainingUnread } from "./notification-unread";
