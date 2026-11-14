/**
 * Run it motion primitives (R2). Docs: docs/DESIGN_SYSTEM.md, Motion.
 * CSS-only pieces live in globals.css: the `press` and `spotlight` utilities,
 * `ripple-ink`, `[data-reveal]` and the motion tokens.
 */
export { MotionProvider, LazyFeatures } from "./motion-provider";
export { CheckDraw } from "./check-draw";
export { Counter } from "./counter";
export { Reveal } from "./reveal";
export { useRipple } from "./ripple";
export { SpotlightCard } from "./spotlight-card";
export { Magnetic } from "./magnetic";
export { useMotionPaused, useFinePointer, motionPaused } from "./preferences";
export { DURATION, EASE, MAGNET, RISE_REM } from "./tokens";
