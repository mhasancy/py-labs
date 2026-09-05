"use server";

import { getDb } from "@/db/client";
import { feedback } from "@/db/schema";
import { currentUser, requireAdmin } from "@/lib/session";
import { deleteFeedbackItem } from "@/lib/queries";
import { revalidatePath } from "next/cache";

export async function submitFeedback(
  message: string,
  screenshot?: string,
): Promise<void> {
  const trimmed = message.trim();
  if (!trimmed || trimmed.length > 2000) return;

  const user = await currentUser();
  let finalMessage = trimmed;
  if (screenshot && screenshot.startsWith("data:image/")) {
    // Keep screenshot payload under 600KB
    if (screenshot.length <= 600000) {
      finalMessage = `${trimmed}\n\n<!--SCREENSHOT-->\n${screenshot}`;
    }
  }

  await (await getDb()).insert(feedback)
    .values({
      userId: user?.id ?? null,
      message: finalMessage,
      createdAt: Date.now(),
    })
    .run();
}

export async function removeFeedback(id: number): Promise<{ ok: boolean }> {
  try {
    await requireAdmin();
    await deleteFeedbackItem(id);
    revalidatePath("/admin");
    revalidatePath("/admin/feedback");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
