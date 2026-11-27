"use server";

import { z } from "zod";
import { currentUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { MAX_TIMER_ACTIVE_SECONDS, TIMER_KEYS, type TimerKey } from "@/lib/xp/contracts";
import { checkTimerSessionEligibility, recordTimerCompletion } from "@/lib/xp/service";

// Same bounds as the award-path guard in the XP service.
const timerSubmissionSchema = z.object({
  timerKey: z.enum(TIMER_KEYS),
  activeSeconds: z.number().int().min(0).max(MAX_TIMER_ACTIVE_SECONDS),
});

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
  timerKey: TimerKey,
  activeSeconds: number,
): Promise<{ ok: boolean; xpAwarded: number; message?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, xpAwarded: 0, message: "Sign in to earn XP." };
  if (!await enforceRateLimit("timer", String(user.id))) {
    return { ok: false, xpAwarded: 0, message: "Too many timer submissions. Please try again later." };
  }
  const parsed = timerSubmissionSchema.safeParse({ timerKey, activeSeconds });
  if (!parsed.success) return { ok: false, xpAwarded: 0, message: "Unknown timer submission." };

  const eligibility = await checkTimerSessionEligibility(user.id);
  if (!eligibility.eligible) {
    return {
      ok: false,
      xpAwarded: 0,
      message: "Timer stopped due to concurrent sessions on multiple devices.",
    };
  }

  const result = await recordTimerCompletion(user.id, parsed.data.timerKey, parsed.data.activeSeconds);
  return { ok: true, xpAwarded: result.xpAwarded };
}
