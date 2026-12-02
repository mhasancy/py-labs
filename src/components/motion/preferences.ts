"use client";

import { startTransition, useEffect, useState } from "react";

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

/**
 * A browser preference: `server` until mounted, then the real value, applied as
 * a transition. Not `useSyncExternalStore`: where its server and client values
 * differ, React renders again synchronously, which hydrates every waiting
 * Suspense section (a whole lesson) in one long task.
 */
function usePreference(subscribe: (onChange: () => void) => () => void, read: () => boolean, server: boolean): boolean {
  const [value, setValue] = useState(server);
  useEffect(() => {
    const sync = () => startTransition(() => setValue(read()));
    sync();
    return subscribe(sync);
  }, [subscribe, read]);
  return value;
}

/** Server render and hydration assume paused, so nothing moves before the client knows. */
export function useMotionPaused(): boolean {
  return usePreference(subscribePaused, motionPaused, true);
}

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

function subscribePointer(onChange: () => void): () => void {
  const media = window.matchMedia(FINE_POINTER);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const finePointer = () => window.matchMedia(FINE_POINTER).matches;

/** A mouse or trackpad that can hover. Pointer effects never run on touch. */
export function useFinePointer(): boolean {
  return usePreference(subscribePointer, finePointer, false);
}
