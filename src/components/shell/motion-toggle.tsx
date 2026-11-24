"use client";

import { useState } from "react";
import { motionCookie } from "@/lib/motion-preference";

/**
 * "Pause motion" in the footer. Sets `<html data-motion="off">`, which zeroes
 * every motion token and tells Motion React to land on end states, and keeps
 * the choice in a cookie for the next page. A toggle button, so its pressed
 * state is announced.
 */
export function MotionToggle({ initialPaused }: { initialPaused: boolean }) {
  const [paused, setPaused] = useState(initialPaused);
  const toggle = () => {
    const next = !paused;
    setPaused(next);
    if (next) document.documentElement.dataset.motion = "off";
    else delete document.documentElement.dataset.motion;
    document.cookie = motionCookie(next);
  };
  return (
    <button
      type="button"
      aria-pressed={paused}
      onClick={toggle}
      data-testid="button-motion"
      className="min-h-11 cursor-pointer text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
    >
      Pause motion
    </button>
  );
}
