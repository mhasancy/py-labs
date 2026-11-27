"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

/** Flips the theme cookie (legacy/fallback). */
export async function toggleTheme(): Promise<void> {
  const store = await cookies();
  const current = store.get(THEME_COOKIE)?.value ?? "dark";
  const next = current === "dark" ? "light" : "dark";
  store.set(THEME_COOKIE, next, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

/** Non-blocking cookie persistence for instant client-side theme switching. */
export async function setThemeCookieAction(next: Theme): Promise<void> {
  const store = await cookies();
  // A Server Action is a public endpoint; its TypeScript type is not checked at runtime.
  store.set(THEME_COOKIE, next === "light" ? "light" : "dark", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
