/**
 * Motion tokens for Motion React, mirroring the CSS variables in globals.css
 * (tests/motion-primitives.test.tsx keeps the two in step). Durations are in
 * seconds, as Motion expects. Run it motion is crisp and quick: presses and
 * state changes use `crisp`, arrivals and drawn lines `settle`.
 */
export const DURATION = {
  press: 0.12,
  quick: 0.18,
  base: 0.26,
  slow: 0.42,
  draw: 0.6,
} as const;

export const EASE = {
  crisp: [0.2, 0.7, 0.2, 1],
  settle: [0.16, 1, 0.3, 1],
} as const;

/** Rise distance for Reveal, in rem (CSS `--motion-rise`). */
export const RISE_REM = 0.75;

/** Share of the pointer's offset from centre a magnetic control follows. */
export const MAGNET = { x: 0.25, y: 0.35 } as const;

/** Spring for pointer-following motion: quick to start, settles without wobble. */
export const POINTER_SPRING = { stiffness: 260, damping: 26, mass: 0.6 } as const;
