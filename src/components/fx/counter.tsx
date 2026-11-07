"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "./use-reduced-motion";

/** Roll-up length: long enough to read as counting, short enough to stay crisp. */
export const COUNTER_MS = 600;
// A fixed locale keeps server and client output identical (no hydration mismatch).
const format = (n: number) => n.toLocaleString("en-US");

/**
 * A number that rolls up to `value` from `from` on mount, and from its last
 * value on every change. Server HTML and reduced motion show the final value;
 * screen readers always read the final value, never the intermediate digits.
 */
export function Counter({ value, from = 0, className }: { value: number; from?: number; className?: string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const start = useRef(from);

  // Layout effect: the starting digit replaces the server value before paint, so nothing flashes.
  useLayoutEffect(() => {
    const begin = start.current;
    start.current = value;
    if (reduced || begin === value) {
      setShown(value);
      return;
    }
    setShown(begin);
    const t0 = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - t0) / COUNTER_MS);
      const eased = 1 - (1 - progress) ** 3;
      setShown(Math.round(begin + (value - begin) * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <span className={className}>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
