"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Set by the Worker when it served a signed-in learner the signed-out copy of a reading page. */
export const SHELL_COOKIE = "pylabs_shell";
/** The attribute that hides the header's Sign in buttons until the signed-in parts arrive (globals.css). */
export const SHELL_ATTRIBUTE = "data-shell";
/** Shell refreshes of the same page closer together than this count as one run. */
export const SHELL_REFRESH_WINDOW_MS = 10_000;
/** After this many in one run, the next load renders in full instead, so a failing refresh cannot loop. */
export const SHELL_REFRESH_LIMIT = 2;
/** A cookie the Worker does not know, so it renders the next load of any page in full (guest-html-cache.ts). */
export const NO_SHELL_COOKIE = "pylabs_noshell";
/** The Sign in buttons come back after this long even if the refresh never finishes. */
export const SHELL_REVEAL_AFTER_MS = 5_000;
const SHELL_REFRESH_KEY = "pylabs-shell-refresh";

export function hasShellCookie(cookie: string): boolean {
  return cookie.split(";").some(part => part.trim() === `${SHELL_COOKIE}=1`);
}

/**
 * True when this page may refresh now. A run of quick shell loads of one page
 * (a refresh that fails makes Next load the page again) stops after
 * SHELL_REFRESH_LIMIT. Without storage it refuses, rather than risk a loop.
 */
function mayRefresh(path: string, now: number): boolean {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(SHELL_REFRESH_KEY) ?? "null") as { path?: string; at?: number; count?: number } | null;
    const sameRun = saved?.path === path && typeof saved.at === "number" && now - saved.at >= 0 && now - saved.at < SHELL_REFRESH_WINDOW_MS;
    const count = sameRun && typeof saved?.count === "number" ? saved.count + 1 : 1;
    window.sessionStorage.setItem(SHELL_REFRESH_KEY, JSON.stringify({ path, at: now, count }));
    return count <= SHELL_REFRESH_LIMIT;
  } catch {
    return false;
  }
}

function reveal() {
  document.documentElement.removeAttribute(SHELL_ATTRIBUTE);
}

/**
 * A signed-in learner on a reading page may get the stored signed-out copy
 * (src/lib/guest-html-cache.ts, signed-in shell), which costs the server almost
 * nothing. This asks Next once for the page's signed-in parts (header, progress,
 * completion button) with a client refresh, which renders no HTML. The refresh
 * keeps what the learner has scrolled to or typed. Without the cookie it does
 * nothing, so a normal signed-in render makes no extra request.
 */
export function SignedInShell() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const started = useRef(false);
  const sawPending = useRef(false);

  useEffect(() => {
    if (started.current || !hasShellCookie(document.cookie)) return;
    started.current = true;
    document.cookie = `${SHELL_COOKIE}=; Path=/; Max-Age=0; Secure; SameSite=Lax`;
    const timer = window.setTimeout(reveal, SHELL_REVEAL_AFTER_MS);
    if (!mayRefresh(window.location.pathname, Date.now())) {
      // Ask the Worker for one full render instead. That load sets no shell cookie, so it cannot loop.
      window.clearTimeout(timer);
      document.cookie = `${NO_SHELL_COOKIE}=1; Path=/; Max-Age=60; Secure; SameSite=Lax`;
      window.location.reload();
      return;
    }
    startTransition(() => router.refresh());
  }, [router]);

  // Show the header's buttons again once the refresh has landed (pending went true, then false).
  useEffect(() => {
    if (pending) sawPending.current = true;
    else if (sawPending.current) reveal();
  }, [pending]);

  return null;
}
