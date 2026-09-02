"use server";

import { getDb } from "@/db/client";
import { feedback } from "@/db/schema";
import { currentUser, requireAdmin } from "@/lib/session";
import { deleteFeedbackItem } from "@/lib/queries";
import { revalidatePath } from "next/cache";

export async function submitFeedback(message: string): Promise<void> {
  if (!message.trim() || message.length > 1000) return;

  const user = await currentUser();
  await (await getDb()).insert(feedback)
    .values({
      userId: user?.id ?? null,
      message: message.trim(),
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
