"use client";

import { prefersReducedMotion } from "./use-reduced-motion";

const EFFECT = { pass: "fx-pulse", fail: "fx-shake" } as const;

/**
 * Plays pass (success pulse) or fail (short shake) feedback on a result
 * element. Point it at the result card, never the editor or terminal, whose
 * size and position must stay stable. Restarts cleanly when replayed and does
 * nothing under reduced motion: the result's own text and colour carry the state.
 */
export function playFeedback(element: HTMLElement | null, kind: keyof typeof EFFECT): void {
  if (!element || prefersReducedMotion()) return;
  const effect = EFFECT[kind];
  element.classList.remove(EFFECT.pass, EFFECT.fail);
  void element.offsetWidth; // restart the animation if the same class is replayed
  element.classList.add(effect);
  element.addEventListener("animationend", () => element.classList.remove(effect), { once: true });
}

/** A check mark that draws itself in (`fx-check-draw`); drawn at once under reduced motion. */
export function PassCheck({ className, label = "Passed" }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
      className={className ? `fx-check-draw ${className}` : "fx-check-draw"}
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
