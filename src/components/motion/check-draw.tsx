"use client";

import { m } from "motion/react";
import { DURATION, EASE } from "./tokens";
import { LazyFeatures } from "./motion-provider";

/**
 * A tick that draws itself when `checked` turns true (a passing test, a saved
 * Lab step). A tick already checked on first render is drawn without motion.
 * Decorative: say what passed in text beside it.
 */
export function CheckDraw({
  checked,
  className,
}: {
  checked: boolean;
  className?: string;
}) {
  return (
    <LazyFeatures>
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className ?? "h-4 w-4"}
        aria-hidden="true"
        data-checked={checked ? "true" : "false"}
      >
        <m.path
          d="M3.5 8.5l3 3 6-7"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{
            pathLength: { duration: DURATION.draw, ease: EASE.settle },
            opacity: { duration: DURATION.press },
          }}
        />
      </svg>
    </LazyFeatures>
  );
}
