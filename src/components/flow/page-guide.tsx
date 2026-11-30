"use client";

import { useRef } from "react";
import { useScrollFrame } from "./use-scroll-frame";

export type GuideStop = { id: string; label: string };

/**
 * Where you are on a long page, in words: every section by name in one bar, the
 * pointer on the one being read, and a press to go there. It waits until the
 * first screen has been left and steps aside for the footer. Wide screens only.
 */
export function PageGuide({ stops }: { stops: readonly GuideStop[] }) {
  const root = useRef<HTMLElement>(null);
  const last = useRef("");

  useScrollFrame(() => {
    const nav = root.current;
    if (!nav) return;
    const middle = window.innerHeight * 0.5;
    let current = 0;
    stops.forEach((stop, index) => {
      const box = document.getElementById(stop.id)?.getBoundingClientRect();
      if (box && box.top <= middle) current = index;
    });
    const footer = document.querySelector('[data-testid="site-footer"]')?.getBoundingClientRect();
    const shown = window.scrollY > window.innerHeight * 0.6 && (!footer || footer.top > window.innerHeight - 64);
    const next = String(shown || nav.contains(document.activeElement));
    const key = `${current} ${next}`;
    if (key === last.current) return;
    return () => {
      last.current = key;
      nav.querySelectorAll("a").forEach((link, index) => {
        if (index === current) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
      nav.dataset.shown = next;
    };
  });

  return (
    <nav ref={root} aria-label="Sections of this page" className="page-guide" data-shown="false">
      <ul>
        {stops.map((stop) => (
          <li key={stop.id}>
            <a href={`#${stop.id}`}>{stop.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
