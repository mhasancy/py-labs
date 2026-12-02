"use client";

import { useSyncExternalStore } from "react";

/**
 * One switch for everything that keeps moving on the first screen: the field of
 * lessons and the headline's word. The hero's pause button sets it.
 */
let held = false;
const listeners = new Set<() => void>();

export function setHeroHeld(next: boolean) {
  held = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useHeroHeld(): boolean {
  return useSyncExternalStore(subscribe, () => held, () => false);
}
