"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether motion is paused: the reader asks for reduced motion, or turned motion
 * off on the page (`<html data-motion="off">`, set by the shell's "Pause motion"
 * control). Paused motion means every effect shows its end state at once.
 */
function subscribePaused(onChange: () => void): () => void {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const observer = new MutationObserver(onChange);
  media.addEventListener("change", onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => {
    media.removeEventListener("change", onChange);
    observer.disconnect();
  };
}

export function motionPaused(): boolean {
  return (
    document.documentElement.dataset.motion === "off" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Server render and hydration assume paused, so nothing moves before the client knows. */
export function useMotionPaused(): boolean {
  return useSyncExternalStore(subscribePaused, motionPaused, () => true);
}

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

function subscribePointer(onChange: () => void): () => void {
  const media = window.matchMedia(FINE_POINTER);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** A mouse or trackpad that can hover. Pointer effects never run on touch. */
export function useFinePointer(): boolean {
  return useSyncExternalStore(subscribePointer, () => window.matchMedia(FINE_POINTER).matches, () => false);
}
