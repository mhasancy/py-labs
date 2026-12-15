"use client";

import { useEffect, useRef, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const barRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startProgress = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const el = barRef.current;
    if (!el) return;

    // Reset bar instantly
    el.style.transition = "none";
    el.style.width = "0%";
    el.style.opacity = "1";

    // Force reflow
    void el.offsetWidth;

    // Fast initial leap to 65% in 250ms
    el.style.transition = "width 250ms cubic-bezier(0.16, 1, 0.3, 1)";
    el.style.width = "65%";

    // Slow glide to 85% if page takes longer
    timerRef.current = setTimeout(() => {
      if (barRef.current) {
        barRef.current.style.transition = "width 2.5s cubic-bezier(0.16, 1, 0.3, 1)";
        barRef.current.style.width = "85%";
      }
    }, 250);
  };

  const completeProgress = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const el = barRef.current;
    if (!el) return;

    // Zip to 100% then fade out
    // Motion tokens, so reduced or paused motion lands the bar at once.
    el.style.transition = "width var(--motion-press) var(--ease-crisp), opacity var(--motion-quick) var(--motion-press) var(--ease-crisp)";
    el.style.width = "100%";
    el.style.opacity = "0";

    timerRef.current = setTimeout(() => {
      if (barRef.current) {
        barRef.current.style.transition = "none";
        barRef.current.style.width = "0%";
      }
    }, 350);
  };

  // When route changes, complete the animation
  useEffect(() => {
    requestAnimationFrame(() => {
      completeProgress();
    });
  }, [pathname, searchParams]);

  // Intercept click on internal links to give instant 0ms visual feedback
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href) return;

      // Ignore anchor jumps, tel, mailto, target="_blank", or download links
      if (
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      ) {
        return;
      }

      try {
        const url = new URL(anchor.href, window.location.href);
        // Only internal links
        if (url.origin !== window.location.origin) return;

        // Skip if exact same URL
        if (
          url.pathname === window.location.pathname &&
          url.search === window.location.search
        ) {
          return;
        }

        startProgress();
      } catch {
        // Ignore invalid URL
      }
    };

    document.addEventListener("click", handleClick, { capture: true });
    return () => {
      document.removeEventListener("click", handleClick, { capture: true });
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-(--layer-progress) pointer-events-none h-[2.5px] overflow-hidden"
    >
      <div
        ref={barRef}
        className="h-full w-0 bg-primary opacity-0 transition-none"
      />
    </div>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <NavigationProgressInner />
    </Suspense>
  );
}
