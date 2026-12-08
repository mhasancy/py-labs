"use server";

import { claimMessages, type LearnerMessage } from "@/db/queries/messages";
import { enforceRateLimit } from "@/lib/rate-limit";
import { currentUser } from "@/lib/session";

/**
 * Claims the signed-in learner's waiting one-time messages and returns them,
 * so the dialog shows each one exactly once. Called only by MessageLoader when
 * the session row says something is waiting; never polled.
 */
export async function claimMyMessages(): Promise<LearnerMessage[]> {
  const user = await currentUser();
  if (!user || !user.pendingMessages) return [];
  if (!await enforceRateLimit("messages", String(user.id))) return [];
  try {
    return await claimMessages(user.id);
  } catch {
    console.warn(JSON.stringify({ event: "message_claim_failed" }));
    return [];
  }
}
