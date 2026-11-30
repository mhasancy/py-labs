"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useFinePointer, useMotionPaused } from "@/components/motion";
import { isBrowsePage } from "@/lib/flow";
import { setPageScroller } from "@/lib/page-scroller";

/**
 * Inertial wheel scrolling on browse pages (src/lib/flow.ts), and the
 * `html[data-flow]` mark that turns the run line on. Lenis is loaded only when
 * it will run: a fine pointer, motion on, a page that is browsed rather than
 * read or worked in. Touch, the keyboard, the scrollbar and every script that
 * calls `scrollTo` stay native, and inner scrollers keep their own wheel.
 */
export function SmoothScroll() {
  const pathname = usePathname();
  const paused = useMotionPaused();
  const fine = useFinePointer();
  const browse = isBrowsePage(pathname);

  // Tab moves focus, and the page must be there when it lands, not on its way.
  useEffect(() => {
    const root = document.documentElement;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab" && root.dataset.keys !== "on") root.dataset.keys = "on";
    };
    const onPointer = () => {
      if (root.dataset.keys) delete root.dataset.keys;
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (!browse || paused) return;
    root.dataset.flow = "on";
    return () => {
      delete root.dataset.flow;
    };
  }, [browse, paused]);

  useEffect(() => {
    if (!browse || paused || !fine) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return;
      const lenis = new Lenis({
        autoRaf: false,
        lerp: 0.13,
        wheelMultiplier: 1,
        smoothWheel: true,
        syncTouch: false,
        prevent: (node: HTMLElement) =>
          Boolean(node.closest?.('[role="dialog"], [role="menu"], [data-slot="popover-content"], .CodeMirror, textarea, details[open]')),
      });
      // Frames only while the page is being scrolled: a page at rest asks for none.
      let frame = 0;
      const step = (time: number) => {
        lenis.raf(time);
        frame = lenis.isScrolling === "smooth" ? requestAnimationFrame(step) : 0;
      };
      const offWheel = lenis.on("virtual-scroll", () => {
        if (frame) return;
        // The clock starts again here, so the first frame is not one long jump.
        lenis.time = performance.now();
        frame = requestAnimationFrame(step);
      });
      setPageScroller((top, smooth) => {
        lenis.scrollTo(top, { immediate: !smooth });
        if (smooth && !frame) {
          lenis.time = performance.now();
          frame = requestAnimationFrame(step);
        }
      });
      stop = () => {
        setPageScroller(null);
        offWheel();
        cancelAnimationFrame(frame);
        lenis.destroy();
      };
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [browse, paused, fine]);

  return null;
}
