"use client";

import { useRef } from "react";
import { useScrollFrame } from "./use-scroll-frame";

export type GuideStop = { id: string; label: string };

/**
 * Where you are on a long page, in words: every section by name in one bar, the
 * pointer on the one being read, and a press to go there. It waits until the
 * first screen has been left and steps aside for the footer. A pinned stage
 * leaves it room; over plain sections it would lie on the words, so there it
 * comes only when the reader turns back up. Wide screens only.
 */
export function PageGuide({ stops }: { stops: readonly GuideStop[] }) {
  const root = useRef<HTMLElement>(null);
  const last = useRef("");
  const from = useRef(0);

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
    const pinned = document.getElementById(stops[current]?.id ?? "")?.querySelector(".story, .wrf");
    const box = pinned?.getBoundingClientRect();
    const held = Boolean(box && box.top <= 0 && box.bottom >= window.innerHeight);
    // A few pixels of drift do not count as turning back.
    const travel = window.scrollY - from.current;
    if (Math.abs(travel) > 12) from.current = window.scrollY;
    const turned = travel < -12 || (travel <= 12 && nav.dataset.shown === "true");
    const there = window.scrollY > window.innerHeight * 0.6 && (!footer || footer.top > window.innerHeight - 64);
    const next = String((there && (held || turned)) || nav.contains(document.activeElement));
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
