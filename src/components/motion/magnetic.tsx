"use client";

import { useCallback, type PointerEvent, type ReactNode } from "react";
import { m, useMotionValue, useSpring } from "motion/react";
import { MAGNET, POINTER_SPRING } from "./tokens";
import { useFinePointer, useMotionPaused } from "./preferences";
import { LazyFeatures } from "./motion-provider";

/**
 * Wraps a control so it leans toward a fine pointer and springs back when the
 * pointer leaves (Run it's call-to-action buttons). Only the wrapper moves; the
 * control keeps its own focus, keyboard and hit target, and touch or paused
 * motion leaves it still.
 */
export function Magnetic({ children, className }: { children: ReactNode; className?: string }) {
  const fine = useFinePointer();
  const paused = useMotionPaused();
  const live = fine && !paused;
  const x = useSpring(useMotionValue(0), POINTER_SPRING);
  const y = useSpring(useMotionValue(0), POINTER_SPRING);

  const move = useCallback(
    (event: PointerEvent<HTMLSpanElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      x.set((event.clientX - box.left - box.width / 2) * MAGNET.x);
      y.set((event.clientY - box.top - box.height / 2) * MAGNET.y);
    },
    [x, y],
  );
  const leave = useCallback(() => {
    x.set(0);
    y.set(0);
  }, [x, y]);

  return (
    <LazyFeatures>
      <m.span
        className={`inline-flex ${className ?? ""}`.trim()}
        style={live ? { x, y } : undefined}
        onPointerMove={live ? move : undefined}
        onPointerLeave={live ? leave : undefined}
        data-magnetic={live ? "on" : "off"}
      >
        {children}
      </m.span>
    </LazyFeatures>
  );
}
