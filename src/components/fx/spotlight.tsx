"use client";

import type { ComponentPropsWithoutRef, PointerEvent } from "react";

/**
 * A surface with a pointer-following glow and border light (`fx-spotlight`).
 * Only a mouse moves the light; touch and pen leave it centred, and the CSS
 * shows it only on devices with hover and a fine pointer. Position is written
 * through the CSSOM, which the strict style CSP allows.
 */
export function Spotlight({ className, onPointerMove, ...props }: ComponentPropsWithoutRef<"div">) {
  const move = (event: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    if (event.pointerType !== "mouse") return;
    const surface = event.currentTarget;
    const box = surface.getBoundingClientRect();
    if (!box.width || !box.height) return;
    surface.style.setProperty("--mx", `${(((event.clientX - box.left) / box.width) * 100).toFixed(1)}%`);
    surface.style.setProperty("--my", `${(((event.clientY - box.top) / box.height) * 100).toFixed(1)}%`);
  };
  return <div {...props} className={className ? `fx-spotlight ${className}` : "fx-spotlight"} onPointerMove={move} />;
}
