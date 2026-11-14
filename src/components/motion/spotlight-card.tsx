"use client";

import { useCallback, type ComponentPropsWithoutRef, type PointerEvent } from "react";
import { useFinePointer, useMotionPaused } from "./preferences";

/**
 * A card whose border and surface catch a light that follows a fine pointer
 * (Run it course cards). Touch, keyboard and paused motion get the plain card;
 * the light carries no information.
 */
export function SpotlightCard({ className, children, ...rest }: ComponentPropsWithoutRef<"div">) {
  const fine = useFinePointer();
  const paused = useMotionPaused();
  const live = fine && !paused;

  const move = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const node = event.currentTarget;
    const box = node.getBoundingClientRect();
    node.style.setProperty("--mx", `${event.clientX - box.left}px`);
    node.style.setProperty("--my", `${event.clientY - box.top}px`);
    node.dataset.spotlight = "on";
  }, []);
  const leave = useCallback((event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.dataset.spotlight = "off";
  }, []);

  return (
    <div
      {...rest}
      className={`spotlight ${className ?? ""}`.trim()}
      data-spotlight="off"
      onPointerMove={live ? move : undefined}
      onPointerLeave={live ? leave : undefined}
    >
      {children}
    </div>
  );
}
