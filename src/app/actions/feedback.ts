"use server";

import { getDb } from "@/db/client";
import { feedback } from "@/db/schema";
import { currentUser, requireAdmin } from "@/lib/session";
import { deleteFeedbackItem } from "@/db/queries/admin";
import { enforceRateLimit } from "@/lib/rate-limit";
import { feedbackTelemetry, normalizeFeedbackMessage, sanitizeFeedbackScreenshot, type FeedbackClientMeta } from "@/lib/feedback-validation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

export type { FeedbackClientMeta, FeedbackTelemetry } from "@/lib/feedback-validation";
export type FeedbackResult = { ok: true } | { ok: false; error: string };

export async function submitFeedback(message: string, screenshot?: string, clientMeta?: FeedbackClientMeta): Promise<FeedbackResult> {
  try {
    const user = await currentUser();
    if (!(await enforceRateLimit("feedback", user ? String(user.id) : undefined))) return { ok: false, error: "Feedback could not be sent. Please try again later." };
    const text = normalizeFeedbackMessage(message);
    const image = sanitizeFeedbackScreenshot(screenshot);
    const h = await headers();
    const clientIp = h.get("cf-connecting-ip") || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const telemetry = feedbackTelemetry(h.get("user-agent"), clientMeta, clientIp);
    const storedMessage = `${text}\n\n<!--CLIENT_META-->\n${JSON.stringify(telemetry)}\n<!--/CLIENT_META-->${image ? `\n\n<!--SCREENSHOT-->\n${image}` : ""}`;
    // The migration adds atomic daily count/byte guards. Deleted feedback does
    // not refund the daily budget, so deleting and resubmitting cannot bypass it.
    await (await getDb()).insert(feedback).values({ userId: user?.id ?? null, message: storedMessage, createdAt: Date.now() }).run();
    return { ok: true };
  } catch {
    console.warn(JSON.stringify({ event: "feedback_submission_failed" }));
    return { ok: false, error: "Feedback could not be sent. Use a message under 2,000 characters and a JPEG screenshot under 384 KiB, or try again later." };
  }
}

export async function removeFeedback(id: number): Promise<{ ok: boolean }> {
  try {
    await requireAdmin();
    if (!Number.isSafeInteger(id) || id <= 0) return { ok: false };
    await deleteFeedbackItem(id);
    revalidatePath("/admin");
    revalidatePath("/admin/feedback");
    return { ok: true };
  } catch {
    console.warn(JSON.stringify({ event: "feedback_delete_failed" }));
    return { ok: false };
  }
}
