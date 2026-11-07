"use client";

import { useCallback, type PointerEvent } from "react";
import { prefersReducedMotion } from "./use-reduced-motion";

/** Longest a wave may stay if `animationend` never fires (hidden element, interrupted animation). */
const WAVE_MAX_MS = 1_000;

/**
 * Click ripple from the press point. Put `fx-ripple` on the host and pass the
 * returned handler as its `onPointerDown`. The wave is decorative
 * (aria-hidden), removes itself, and is skipped under reduced motion.
 */
export function useRipple<T extends HTMLElement>() {
  return useCallback((event: PointerEvent<T>) => {
    if (event.button !== 0 || prefersReducedMotion()) return;
    const host = event.currentTarget;
    const box = host.getBoundingClientRect();
    const size = Math.max(box.width, box.height) * 2;
    const wave = document.createElement("span");
    wave.className = "fx-ripple-wave";
    wave.setAttribute("aria-hidden", "true");
    wave.style.width = `${size}px`;
    wave.style.height = `${size}px`;
    wave.style.left = `${event.clientX - box.left - size / 2}px`;
    wave.style.top = `${event.clientY - box.top - size / 2}px`;
    const remove = () => wave.remove();
    wave.addEventListener("animationend", remove, { once: true });
    window.setTimeout(remove, WAVE_MAX_MS);
    host.appendChild(wave);
  }, []);
}
