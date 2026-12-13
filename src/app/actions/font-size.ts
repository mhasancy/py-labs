"use server";

import { currentUser } from "@/lib/session";
import { setUserFontPreferences } from "@/db/queries/users";
import { clampFontScale, sanitizeLocalScales } from "@/lib/font-size";
import { enforceRateLimit } from "@/lib/rate-limit";

/**
 * Saves font size preferences to the signed-in learner's account.
 * The browser already wrote the scale cookie itself, so guests never call this.
 */
export async function saveFontPreferencesAction(params: {
  globalScale: number;
  localScales: Record<string, number>;
}): Promise<{ ok: boolean }> {
  try {
    const user = await currentUser();
    if (!user) return { ok: false };
    // Over budget, only the account copy waits; the browser cookie already applied.
    if (await enforceRateLimit("preferences", String(user.id))) {
      await setUserFontPreferences(user.id, {
        globalScale: clampFontScale(params.globalScale),
        localScales: sanitizeLocalScales(params.localScales),
      });
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
