/**
 * Same-tab signals for the header's due-review link (WI-16). The header sits
 * in the root layout, which a soft navigation does not render again, so the
 * review session and the quiz results tell it what changed. Display only:
 * the server count wins on the next full render.
 */
const ANSWERED = "pylabs_review_answered";
const COUNT = "pylabs_review_count";

/** One due card was answered and has left today's list. */
export function emitReviewAnswered() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ANSWERED));
}

/** The server reported a fresh due count (after a quiz or exam). */
export function emitReviewCount(count: number) {
  if (typeof window === "undefined" || !Number.isSafeInteger(count) || count < 0) return;
  window.dispatchEvent(new CustomEvent<number>(COUNT, { detail: count }));
}

/** Subscribes the header link; returns the unsubscribe function. */
export function onReviewChange(handlers: { answered: () => void; count: (count: number) => void }) {
  const answered = () => handlers.answered();
  const count = (event: Event) => {
    const value = (event as CustomEvent<unknown>).detail;
    if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) handlers.count(value);
  };
  window.addEventListener(ANSWERED, answered);
  window.addEventListener(COUNT, count);
  return () => {
    window.removeEventListener(ANSWERED, answered);
    window.removeEventListener(COUNT, count);
  };
}
