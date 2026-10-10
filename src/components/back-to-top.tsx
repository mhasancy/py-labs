"use client";

/**
 * Back-to-top button with a circular scroll-progress ring.
 *
 * The button fades in once the learner has scrolled about one viewport down
 * and hides again near the top. A ring around the button fills with the page
 * scroll fraction, so progress is visible exactly where the action is. The
 * ring is updated through a ref (no re-render per scroll frame); only the
 * show/hide flip uses state. Reduced-motion visitors jump instantly instead
 * of smooth-scrolling. The button stays out of the tab order while hidden.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";

/** Reveal the button once the page is scrolled this far down (px). */
export const BACK_TO_TOP_AFTER_PX = 600;

const RING_RADIUS = 20;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function BackToTop() {
  const [visible, setVisible] = useState(false);
  const progressRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (progressRef.current) {
        progressRef.current.style.strokeDashoffset = String(
          RING_CIRCUMFERENCE * (1 - progress),
        );
      }
      setVisible(window.scrollY > BACK_TO_TOP_AFTER_PX && !document.body.hasAttribute("data-feedback-open") && !document.body.hasAttribute("data-popover-open"));
    };
    // Scroll events fire far faster than paint; sample at most once per frame.
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-feedback-open", "data-popover-open"] });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      observer.disconnect();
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
      className={`fixed right-[max(1rem,env(safe-area-inset-right,1rem))] bottom-[max(6.2rem,calc(env(safe-area-inset-bottom,1rem)+5.2rem))] z-50 flex size-8.5 items-center justify-center rounded-full border border-border bg-card shadow-lg hover:scale-105 active:scale-95 transition-all duration-300 hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary ${visible ? "translate-y-0 opacity-60 hover:opacity-80" : "pointer-events-none translate-y-2 opacity-0"}`}
    >
      <svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        className="absolute inset-0 size-full -rotate-90"
      >
        <circle
          cx="22"
          cy="22"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-border"
        />
        <circle
          ref={progressRef}
          cx="22"
          cy="22"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          className="text-primary-text"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE}
          data-testid="back-to-top-progress"
        />
      </svg>
      <ArrowUp size={15} className="text-muted-foreground" />
    </button>
  );
}
