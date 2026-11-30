"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { DURATION } from "./tokens";
import { useMotionPaused } from "./preferences";

/** Expo-out, close to the `settle` curve: fast start, long gentle landing. */
const settleOut = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * A number that counts up to `value` the first time it scrolls into view (Run
 * it counts step, they do not roll). The server HTML, screen readers and
 * paused motion always get the final value; only the visible digits move.
 */
export function Counter({
  value,
  format = (n: number) => n.toLocaleString("en-US"),
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const paused = useMotionPaused();
  const final = format(value);
  // A new `format` identity on re-render must not replay the count.
  const show = useEffectEvent((n: number) => format(n));

  useEffect(() => {
    // Write into React's own text node, so a later `value` still updates it.
    const node = ref.current;
    const text = node?.firstChild;
    if (!node || !text || text.nodeType !== Node.TEXT_NODE) return;
    text.nodeValue = final;
    if (paused || typeof IntersectionObserver === "undefined") return;
    const duration = DURATION.draw * 2 * 1000;
    let frame = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const start = performance.now();
        frame = requestAnimationFrame(function step(now) {
          const progress = Math.min(1, (now - start) / duration);
          text.nodeValue = progress === 1 ? final : show(Math.round(value * settleOut(progress)));
          if (progress < 1) frame = requestAnimationFrame(step);
        });
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [paused, value, final]);

  return (
    <span className={className}>
      <span ref={ref} aria-hidden="true" className="tabular-nums" data-counter>
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
