"use client";

import { useEffect } from "react";

/** How long after the lesson renders the service worker is registered, so it never competes with the page. */
export const OFFLINE_REGISTER_DELAY_MS = 1500;

type Connection = { saveData?: boolean };

/**
 * Keeps a copy of this lesson for reading offline (WI-13 step 2,
 * docs/OFFLINE_READING.md). Rendered only on lesson Read pages. It registers
 * /sw.js with scope /courses/ and asks it to save this lesson's guest copy,
 * which the worker fetches without cookies. Skipped in development, without
 * service worker support, outside a secure context and with Data Saver on.
 */
export function OfflineReading() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!window.isSecureContext || !("serviceWorker" in navigator)) return;
    if ((navigator as Navigator & { connection?: Connection }).connection?.saveData) return;
    const path = window.location.pathname;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/courses/" })
        .then(() => navigator.serviceWorker.ready)
        .then((registration) => {
          if (!cancelled) registration.active?.postMessage({ type: "save-lesson", path });
        })
        .catch(() => undefined);
    }, OFFLINE_REGISTER_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  return null;
}
