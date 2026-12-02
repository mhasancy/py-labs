"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { useFinePointer, useMotionPaused } from "./preferences";

/** Degrees the body leans toward a fine pointer at the edge of the box. */
const LEAN_DEG = 6;

/**
 * Stands its children in a still 3D pose (`tilt`, `tilt-body` in flow.css)
 * and, on a fine pointer, leans the pose a few degrees toward it and settles
 * back when the pointer leaves. Touch and paused motion keep the still pose.
 * Only the body turns; its children keep their own links and focus.
 */
export function Tilt({ children, className }: { children: ReactNode; className?: string }) {
  const fine = useFinePointer();
  const paused = useMotionPaused();
  const live = fine && !paused;
  const ref = useRef<HTMLDivElement>(null);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width - 0.5) * 2 * LEAN_DEG;
    const y = ((event.clientY - box.top) / box.height - 0.5) * -2 * LEAN_DEG;
    node.style.setProperty("--lean-x", `${x.toFixed(2)}deg`);
    node.style.setProperty("--lean-y", `${y.toFixed(2)}deg`);
  };
  const leave = () => {
    ref.current?.style.removeProperty("--lean-x");
    ref.current?.style.removeProperty("--lean-y");
  };

  return (
    <div
      ref={ref}
      className={`tilt ${className ?? ""}`.trim()}
      onPointerMove={live ? move : undefined}
      onPointerLeave={live ? leave : undefined}
    >
      <div className="tilt-body">{children}</div>
    </div>
  );
}
