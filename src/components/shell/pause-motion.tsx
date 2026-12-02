"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { motionCookieString } from "@/lib/motion-preference";

/**
 * "Pause motion" in the footer. Sets `<html data-motion="off">`, which
 * collapses every motion token to zero (globals.css) and tells Motion React to
 * land on end states (MotionProvider watches the attribute), and keeps the
 * choice in a cookie the server reads on the next page. The label stays the
 * same; `aria-pressed` carries the state.
 */
export function PauseMotionButton({ initialPaused }: { initialPaused: boolean }) {
  const [paused, setPaused] = useState(initialPaused);

  const toggle = () => {
    const next = !paused;
    setPaused(next);
    const root = document.documentElement;
    if (next) root.dataset.motion = "off";
    else delete root.dataset.motion;
    try {
      document.cookie = motionCookieString(next, window.location.protocol === "https:");
    } catch {
      // Cookies blocked: the choice still holds for this page.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      data-testid="button-pause-motion"
      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:text-foreground"
    >
      {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
      Pause motion
    </button>
  );
}
