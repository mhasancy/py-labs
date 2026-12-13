import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { currentUser } from "@/lib/session";
import { getUserFontPreferences, type StoredFontPreferences } from "@/db/queries/users";
import { FONT_SCALE_COOKIE, clampFontScale, DEFAULT_FONT_SCALE } from "@/lib/font-size";

// Render-time reads for the root layout. They live outside the "use server"
// file so they are not callable as public Server Actions.

/** Reads the initial font scale from the browser's scale cookie. */
export async function getServerFontScale(): Promise<number> {
  try {
    const cookieVal = (await cookies()).get(FONT_SCALE_COOKIE)?.value;
    if (cookieVal) {
      const parsed = parseFloat(cookieVal);
      if (!isNaN(parsed)) return clampFontScale(parsed);
    }
    return DEFAULT_FONT_SCALE;
  } catch {
    return DEFAULT_FONT_SCALE;
  }
}

const getAccountFontPreferencesCached = cache(
  async (userId: number): Promise<StoredFontPreferences | null> => await getUserFontPreferences(userId),
);

/** Stored font preferences for the signed-in user, read once per request. */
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
