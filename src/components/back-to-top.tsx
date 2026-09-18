"use client";

/**
 * Back-to-top floating button.
 *
 * Appears once the learner has scrolled about one viewport down and hides
 * again near the top. It is translated/faded rather than mounted so the
 * show/hide motion is a smooth transition, and it stays out of the tab order
 * while hidden. Reduced-motion visitors jump instantly instead of scrolling.
 * It stacks above the feedback button on the same right edge.
 */
import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/** Reveal the button once the page is scrolled this far down (px). */
export const BACK_TO_TOP_AFTER_PX = 600;

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      setVisible(window.scrollY > BACK_TO_TOP_AFTER_PX);
    };
    // Scroll events fire far faster than paint; sample at most once per frame
    // and only re-render when crossing the threshold.
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const goTop = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      onClick={goTop}
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      data-testid="button-back-to-top"
      style={{ zoom: "calc(1 / var(--font-scale, 1))" }}
      className={`fixed right-[max(1rem,env(safe-area-inset-right,1rem))] bottom-[max(4.75rem,calc(env(safe-area-inset-bottom,1rem)+3.75rem))] z-50 flex size-11 items-center justify-center rounded-full border border-border bg-card text-muted-fg shadow-lg transition-all duration-300 hover:bg-accent hover:text-fg focus-visible:outline-2 focus-visible:outline-primary ${visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
    >
      <ArrowUp size={18} />
    </button>
  );
}
