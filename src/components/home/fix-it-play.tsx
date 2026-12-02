"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useMotionPaused } from "@/components/motion";
import { Button } from "@/components/ui";
import { FIX_IT_DONE, FixItDemo, type FixItStep } from "./fix-it-demo";

/** Milliseconds each step holds before the next, step 0 first. */
const HOLD = [1100, 1000, 900, 800] as const;

/**
 * The Lab window on Home solves its Fix it task once when it comes into view,
 * then rests on the passing state; "Play it again" tells it once more. Server
 * HTML and paused motion show the solved task and no replay control.
 */
export function FixItPlay({ className }: { className?: string }) {
  const paused = useMotionPaused();
  const [step, setStep] = useState<FixItStep>(FIX_IT_DONE);
  const [runs, setRuns] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  // First play: once, when the window is on screen.
  useEffect(() => {
    const node = ref.current;
    if (paused || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      setRuns((count) => (count === 0 ? 1 : count));
    }, { threshold: 0.6 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [paused]);

  // Each run walks 0 to 4 on timers; pausing motion lands on the end at once.
  useEffect(() => {
    if (runs === 0 || paused) return;
    const timers: number[] = [window.setTimeout(() => setStep(0), 0)];
    let at = 0;
    HOLD.forEach((hold, index) => {
      at += hold;
      timers.push(window.setTimeout(() => setStep((index + 1) as FixItStep), at));
    });
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      // An interrupted run (motion paused mid-story) rests on the end state.
      setStep(FIX_IT_DONE);
    };
  }, [runs, paused]);

  const shown = paused ? FIX_IT_DONE : step;

  return (
    <div ref={ref} className={className}>
      <FixItDemo step={shown} />
      {paused ? null : (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => setRuns((count) => count + 1)}
          disabled={shown !== FIX_IT_DONE}
          data-testid="button-fix-it-replay"
        >
          <RotateCcw aria-hidden="true" /> Play it again
        </Button>
      )}
    </div>
  );
}
