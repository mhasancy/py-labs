"use client";

import { useCallback, type PointerEvent } from "react";
import { motionPaused } from "./preferences";

/**
 * Ink that spreads from the press point of a button (Run it's Run button).
 * Spread the returned handler onto a `relative overflow-hidden` element. The
 * ink is decorative, removed when its animation ends, and skipped when motion
 * is paused.
 */
export function useRipple() {
  return useCallback((event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || motionPaused()) return;
    const host = event.currentTarget;
    const box = host.getBoundingClientRect();
    // Large enough to cover the farthest corner from the press point.
    const radius = Math.hypot(Math.max(event.clientX - box.left, box.right - event.clientX), Math.max(event.clientY - box.top, box.bottom - event.clientY));
    const ink = document.createElement("span");
    ink.className = "ripple-ink";
    ink.setAttribute("aria-hidden", "true");
    ink.style.width = ink.style.height = `${radius * 2}px`;
    ink.style.left = `${event.clientX - box.left - radius}px`;
    ink.style.top = `${event.clientY - box.top - radius}px`;
    ink.addEventListener("animationend", () => ink.remove(), { once: true });
    host.append(ink);
  }, []);
}
