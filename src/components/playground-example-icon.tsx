import type { ReactNode } from "react";

/**
 * A small line drawing for each Playground starter program (owner 2026-12-20:
 * the examples moved above the editor, each with a picture of what it does).
 * Drawn with currentColor, so the token class on the parent sets the colour
 * in both themes; decorative, because the link text names the example.
 */
const SHAPES: Record<string, ReactNode> = {
  // A speech bubble with a prompt and a cursor: input().
  "interactive-input": (
    <>
      <path d="M4 5h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9l-5 4v-4H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
      <path d="M6 10h7" />
      <path d="M15 10h2" />
    </>
  ),
  // The five-pointed star the turtle draws.
  "turtle-star": <polyline points="12,2.5 15.5,20 3,9 21,9 8.5,20 12,2.5" />,
  // Axes and four bars: a Matplotlib chart.
  "matplotlib-chart": (
    <>
      <path d="M3 3v18h18" />
      <path d="M7.5 17v-4M11.5 17V8M15.5 17v-6M19.5 17V5" />
    </>
  ),
  // Lines of code with a pointer on one: step through.
  "step-algorithm": (
    <>
      <path d="M10 5h11M10 12h11M10 19h7" />
      <path d="M3 9l4 3-4 3" />
    </>
  ),
  // A 3 by 3 grid: a NumPy array.
  "numpy-arrays": (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
    </>
  ),
};

export function PlaygroundExampleIcon({ id, className }: { id: string; className?: string }) {
  const shape = SHAPES[id];
  if (!shape) return null;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {shape}
    </svg>
  );
}
