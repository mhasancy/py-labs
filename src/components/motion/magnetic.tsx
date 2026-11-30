"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { MAGNET } from "./tokens";
import { useFinePointer, useMotionPaused } from "./preferences";

/**
 * Wraps a control so it leans toward a fine pointer and settles back when the
 * pointer leaves (Run it's call-to-action buttons). Only the wrapper moves; the
 * control keeps its own focus, keyboard and hit target, and touch or paused
 * motion leaves it still.
 */
export function Magnetic({ children, className }: { children: ReactNode; className?: string }) {
  const fine = useFinePointer();
  const paused = useMotionPaused();
  const live = fine && !paused;
  const ref = useRef<HTMLSpanElement>(null);

  const move = (event: PointerEvent<HTMLSpanElement>) => {
    const node = ref.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) * MAGNET.x;
    const y = (event.clientY - box.top - box.height / 2) * MAGNET.y;
    node.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.translate = "";
  };

  return (
    <span
      ref={ref}
      className={`inline-flex transition-[translate] duration-(--motion-base) ease-settle ${className ?? ""}`.trim()}
      onPointerMove={live ? move : undefined}
      onPointerLeave={live ? leave : undefined}
      data-magnetic={live ? "on" : "off"}
    >
      {children}
    </span>
  );
}
