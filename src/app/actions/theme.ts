"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { THEME_COOKIE } from "@/lib/theme";

/** Flips the theme cookie and re-renders the current layout with the new class. */
export async function toggleTheme(): Promise<void> {
  const store = await cookies();
  const current = store.get(THEME_COOKIE)?.value ?? "dark";
  const next = current === "dark" ? "light" : "dark";
  store.set(THEME_COOKIE, next, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}
