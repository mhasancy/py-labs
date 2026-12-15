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
      className={`dock-button relative transition-[color,border-color,opacity] duration-(--motion-quick) ease-crisp ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <svg
        viewBox="0 0 44 44"
        aria-hidden="true"
        className="size-5 xl:absolute xl:inset-0 xl:size-full xl:p-1"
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
          // A circle starts at three o'clock; the ring starts at twelve.
          transform="rotate(-90 22 22)"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE}
          data-testid="back-to-top-progress"
        />
      </svg>
      <ArrowUp aria-hidden="true" className="size-3.5 hidden xl:block" />
      <span className="dock-label" aria-hidden="true">
        Top
      </span>
    </button>
  );
}
