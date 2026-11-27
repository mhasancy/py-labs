import "server-only";
import { cookies } from "next/headers";

export type Theme = "light" | "dark";
export const THEME_COOKIE = "MahadiLabs_theme";

/**
 * Theme lives in a cookie rather than localStorage on purpose: the server can
 * read it while rendering, so `<html class="dark">` is correct in the very first
 * byte of HTML. That removes the light-mode flash that every localStorage-based
 * toggle has to paper over with a blocking inline script.
 */
export async function getTheme(): Promise<Theme> {
  const store = await cookies();
  return store.get(THEME_COOKIE)?.value === "light" ? "light" : "dark";
}
