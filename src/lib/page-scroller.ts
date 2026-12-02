/**
 * The page's inertial scroller, when one is running (src/components/flow/smooth-scroll.tsx).
 * A script that moves the page while it eases a wheel scroll must go through it:
 * its next frame would otherwise put the page back where it was heading.
 */
type Scroller = (top: number, smooth: boolean) => void;

let current: Scroller | null = null;

export function setPageScroller(scroller: Scroller | null) {
  current = scroller;
}

/** Scrolls the window to `top`, through the inertial scroller when there is one. */
export function scrollPageTo(top: number, smooth: boolean) {
  if (current) current(top, smooth);
  else window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
}
