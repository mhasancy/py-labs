"use client";

import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { motionPaused } from "./preferences";

/**
 * Content that rises in the first time it scrolls into view. The server HTML
 * shows it, so it reads without JavaScript or motion. After hydration, only an
 * element still below the fold is hidden (`data-reveal="pending"`) and then
 * shown by an IntersectionObserver; anything already on screen never flashes.
 * Paused motion leaves everything shown.
 */
export function Reveal({
  as: Tag = "div",
  children,
  className,
}: {
  as?: ElementType;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || motionPaused() || typeof IntersectionObserver === "undefined") return;
    if (node.getBoundingClientRect().top < window.innerHeight) return;
    node.dataset.reveal = "pending";
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        node.dataset.reveal = "shown";
        observer.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      node.dataset.reveal = "shown";
    };
  }, []);

  return (
    <Tag ref={ref} className={className} data-reveal="shown">
      {children}
    </Tag>
  );
}
