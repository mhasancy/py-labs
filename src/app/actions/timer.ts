"use server";

import { currentUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  checkTimerSessionEligibility,
  recordTimerCompletion,
} from "@/lib/xp/service";

export async function checkTimerSession(): Promise<{
  eligible: boolean;
  reason?: "multi_device" | "guest" | "unauthorized";
  activeSessions: number;
}> {
  const user = await currentUser();
  if (!user) return { eligible: true, reason: "guest", activeSessions: 0 };
  return await checkTimerSessionEligibility(user.id);
}

export async function submitTimerCompletion(
  timerKey: "cheatsheet" | "docs",
  activeSeconds: number,
): Promise<{ ok: boolean; xpAwarded: number; message?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, xpAwarded: 0, message: "Sign in to earn XP." };
  if (!await enforceRateLimit("timer", String(user.id))) {
    return { ok: false, xpAwarded: 0, message: "Too many timer submissions. Please try again later." };
  }

  const eligibility = await checkTimerSessionEligibility(user.id);
  if (!eligibility.eligible) {
    return {
      ok: false,
      xpAwarded: 0,
      message: "Timer stopped due to concurrent sessions on multiple devices.",
    };
  }

  const result = await recordTimerCompletion(user.id, timerKey, activeSeconds);
  return { ok: true, xpAwarded: result.xpAwarded };
}
