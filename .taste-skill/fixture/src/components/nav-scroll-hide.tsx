"use client";

/**
 * Hide-on-scroll adapter for the fixed site header.
 *
 * The header itself stays a server component: this island only flips the
 * `data-nav-hidden` attribute on `#navigation`, and globals.css owns the
 * transition. Nothing is measured in React state, so scrolling never re-renders
 * navigation markup. The header is translated rather than removed, and it comes
 * back on the first upward scroll, on focus inside it, while its drawer or
 * dropdown is open, and on every route change; visitors who prefer reduced
 * motion keep a static bar.
 */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { nextNavHidden } from "@/lib/nav-scroll";

/**
 * True when the engine is showing a keyboard focus ring on that element.
 * Older engines without `:focus-visible` report false; the header still comes
 * back through the `focusin` reveal, so no tab stop is ever unreachable.
 */
function keyboardFocused(element: Element | null): boolean {
  if (!element) return false;
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
}

export function NavScrollHide() {
  const pathname = usePathname();
  // Set by the scroll effect so a route change can reveal the header without
  // re-installing the listeners.
  const revealRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const header = document.getElementById("navigation");
    if (!header) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // A native drawer (<details open>) or an open Radix dropdown
    // (`data-state="open"` on its trigger) suspends sliding. So does a visible
    // keyboard focus ring inside the header: a keyboard user must never tab
    // into a bar that has moved off screen. A mouse click also leaves focus on
    // the link it hit, but that must not pin the bar open for the rest of the
    // session, which is why only keyboard-visible focus counts.
    const engaged = () => {
      if (header.querySelector('details[open], [data-state="open"]') !== null) {
        return true;
      }
      const active = document.activeElement;
      return (
        header === active || (header.contains(active) && keyboardFocused(active))
      );
    };

    let hidden = false;
    let previousY = window.scrollY;
    let frame = 0;

    const apply = (next: boolean) => {
      if (next === hidden) return;
      hidden = next;
      if (next) header.setAttribute("data-nav-hidden", "true");
      else header.removeAttribute("data-nav-hidden");
    };

    const sync = () => {
      frame = 0;
      const y = window.scrollY;
      apply(
        nextNavHidden(hidden, {
          y,
          previousY,
          engaged: engaged(),
          reducedMotion: reducedMotion.matches,
        }),
      );
      previousY = y;
    };

    // Scroll events fire far faster than paint, so at most one decision per
    // animation frame is made and the offset is sampled there.
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(sync);
    };

    const reveal = () => {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      previousY = window.scrollY;
      apply(false);
    };

    revealRef.current = reveal;
    // A reload or a history restore can land mid-document, so always start from
    // the visible state instead of inheriting a stale attribute.
    reveal();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pageshow", reveal);
    header.addEventListener("focusin", reveal);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pageshow", reveal);
      header.removeEventListener("focusin", reveal);
      if (frame) window.cancelAnimationFrame(frame);
      revealRef.current = null;
      header.removeAttribute("data-nav-hidden");
    };
  }, []);

  // Client navigation keeps the same header element, so a page opened from a
  // scrolled page must not start with the bar still hidden.
  useEffect(() => {
    revealRef.current?.();
  }, [pathname]);

  return null;
}
