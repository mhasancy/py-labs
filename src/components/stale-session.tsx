"use client";

import { useEffect } from "react";

/** A reload for the same page within this window is skipped, so a page and header that keep disagreeing cannot loop. */
export const STALE_RELOAD_WINDOW_MS = 60_000;
const STALE_RELOAD_KEY = "pylabs-stale-reload";

/** True when this page was already reloaded for a stale session in the last minute. */
function reloadedRecently(path: string, now: number): boolean {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STALE_RELOAD_KEY) ?? "null") as { path?: string; at?: number } | null;
    return saved?.path === path && typeof saved.at === "number" && now - saved.at >= 0 && now - saved.at < STALE_RELOAD_WINDOW_MS;
  } catch {
    // No storage (private mode, blocked): do not reload at all rather than risk a loop.
    return true;
  }
}

/**
 * Rendered by pages that checked the session and found none. Navigation keeps
 * the shared layout, so the header can still show a learner whose session has
 * since expired. Reload once to draw both from the same render. No request is
 * made unless they disagree, and the page is reloaded at most once a minute,
 * so a page that renders this while the learner is still signed in cannot
 * reload itself over and over.
 */
export function StaleSession() {
  useEffect(() => {
    if (!document.querySelector("#navigation[data-signed-in]")) return;
    const path = window.location.pathname;
    const now = Date.now();
    if (reloadedRecently(path, now)) return;
    try {
      window.sessionStorage.setItem(STALE_RELOAD_KEY, JSON.stringify({ path, at: now }));
    } catch {
      return;
    }
    window.location.reload();
  }, []);
  return null;
}
