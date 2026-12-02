"use server";

import { cookies } from "next/headers";
import { currentUser } from "@/lib/session";
import { setUserFontPreferences, getUserFontPreferences, type StoredFontPreferences } from "@/db/queries/users";
import { FONT_SCALE_COOKIE, clampFontScale, DEFAULT_FONT_SCALE, sanitizeLocalScales } from "@/lib/font-size";
import { enforceRateLimit } from "@/lib/rate-limit";

/**
 * Persists font size preferences to server cookie and user account in the database.
 */
export async function saveFontPreferencesAction(params: {
  globalScale: number;
  localScales: Record<string, number>;
  activeScale: number;
}): Promise<{ ok: boolean }> {
  try {
    const store = await cookies();
    const safeActive = clampFontScale(params.activeScale);
    store.set(FONT_SCALE_COOKIE, String(safeActive), {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });

    const user = await currentUser();
    // Over budget, only the account copy waits; the cookie above already applied.
    if (user && await enforceRateLimit("preferences", String(user.id))) {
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

/**
 * Reads initial font scale from server cookie for SSR.
 */
export async function getServerFontScale(): Promise<number> {
  try {
    const store = await cookies();
    const cookieVal = store.get(FONT_SCALE_COOKIE)?.value;
    if (cookieVal) {
      const parsed = parseFloat(cookieVal);
      if (!isNaN(parsed)) return clampFontScale(parsed);
    }
    return DEFAULT_FONT_SCALE;
  } catch {
    return DEFAULT_FONT_SCALE;
  }
}

import { cache } from "react";

const getAccountFontPreferencesCached = cache(
  async (userId: number): Promise<StoredFontPreferences | null> => {
    return await getUserFontPreferences(userId);
  },
);

/**
 * Fetches stored font preferences for the signed-in user if available (cached per request).
 */
export async function getAccountFontPreferences(): Promise<{
  globalScale: number;
  localScales: Record<string, number>;
} | null> {
  try {
    // The scale cookie is written with the browser's own saved preferences,
    // which FontSizeProvider prefers over the account copy. With the cookie
    // present the account read would be discarded, so it is skipped.
    if ((await cookies()).has(FONT_SCALE_COOKIE)) return null;
    const user = await currentUser();
    if (!user) return null;
    return await getAccountFontPreferencesCached(user.id);
  } catch {
    return null;
  }
}
