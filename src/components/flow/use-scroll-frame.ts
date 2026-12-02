"use client";

import { useEffect, useEffectEvent } from "react";

/** Reads layout; returns what to write, or nothing when nothing changed. */
export type ScrollSample = () => (() => void) | void;

const samples = new Set<ScrollSample>();
let frame = 0;

/** Every reader first, then every writer, so a frame lays the page out once. */
function tick() {
  frame = 0;
  const writes: (() => void)[] = [];
  for (const sample of samples) {
    const write = sample();
    if (write) writes.push(write);
  }
  for (const write of writes) write();
}

function request() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function subscribe(sample: ScrollSample) {
  if (samples.size === 0) {
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
  }
  samples.add(sample);
  request();
  return () => {
    samples.delete(sample);
    if (samples.size > 0) return;
    window.removeEventListener("scroll", request);
    window.removeEventListener("resize", request);
    cancelAnimationFrame(frame);
    frame = 0;
  };
}

/**
 * Calls `sample` at most once a frame while the page scrolls or resizes, and
 * once at the start. All samples on a page share one frame: each reads layout
 * and returns its writes, which run after the last read. Write only what
 * changed, and put a custom property on the element that uses it: one set on a
 * section restyles everything inside it. Scrolling never re-renders React.
 */
export function useScrollFrame(sample: ScrollSample, active = true) {
  const run = useEffectEvent(sample);
  useEffect(() => {
    if (!active) return;
    return subscribe(() => run());
  }, [active]);
}

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
