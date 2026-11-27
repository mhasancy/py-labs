/**
 * Pure decision for the site header's hide-on-scroll behaviour.
 *
 * The header is fixed, so it can slide out of the reading path while a learner
 * scrolls down and return the moment they scroll back up. Only the thresholds
 * and the state transition live here: the browser island that owns the DOM
 * attribute (src/components/nav-scroll-hide.tsx) stays a thin adapter, and the
 * rule can be tested without a DOM or a browser.
 */

/**
 * Never slide the header away this close to the top of the document (px).
 * Kept to a single-digit guard so one flick down from the very top already
 * hides the bar, while rubber-band/sub-pixel noise at y=0 still shows it.
 */
export const NAV_HIDE_AFTER_PX = 8;

/** Ignore sub-pixel, momentum and zoom rounding jitter below this delta (px). */
export const NAV_SCROLL_DELTA_PX = 6;

export type NavVisibilityInput = {
  /** Current vertical scroll offset. */
  y: number;
  /** Offset observed on the previous animation frame. */
  previousY: number;
  /**
   * Something in the header holds the interaction: focus inside it, or an open
   * drawer/dropdown. A control the learner is using must never move away.
   */
  engaged: boolean;
  /** The visitor prefers reduced motion, so the header never slides. */
  reducedMotion: boolean;
};

/**
 * Resolves the header state for the current scroll sample. Scrolling further
 * down hides it, scrolling up (or anything that makes it unreachable) brings it
 * back, and movement below the jitter threshold keeps whatever state it is in.
 */
export function nextNavHidden(hidden: boolean, input: NavVisibilityInput): boolean {
  if (input.reducedMotion || input.engaged || input.y <= NAV_HIDE_AFTER_PX) {
    return false;
  }
  const delta = input.y - input.previousY;
  if (delta >= NAV_SCROLL_DELTA_PX) return true;
  if (delta <= -NAV_SCROLL_DELTA_PX) return false;
  return hidden;
}
