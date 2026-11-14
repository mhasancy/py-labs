"use client";

import type { ReactNode } from "react";
import { LazyMotion, MotionConfig } from "motion/react";
import { DURATION, EASE } from "./tokens";
import { useMotionPaused } from "./preferences";

/**
 * App-wide Motion settings (about 1 KB). When the reader prefers reduced
 * motion or paused motion on the page, Motion skips transforms and layout
 * animation and lands on end states. Animation features are not loaded here:
 * each primitive that animates wraps itself in LazyFeatures, so a page pays
 * for Motion only when it shows one.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const paused = useMotionPaused();
  return (
    <MotionConfig reducedMotion={paused ? "always" : "user"} transition={{ duration: DURATION.base, ease: EASE.crisp }}>
      {children}
    </MotionConfig>
  );
}

const loadFeatures = () => import("./features").then((module) => module.default);

/** Loads Motion's DOM animation features (one shared, cached chunk) for the `m` components inside. */
export function LazyFeatures({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}
