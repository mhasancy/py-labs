"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { motionPaused } from "@/components/motion/preferences";
import type { LessonSectionLink } from "./section";

/**
 * The lesson's sticky section bar (R4, Run it): one pill per section that
 * exists, the one being read lit, and a line along the bottom that fills as
 * the page is read (CSS `reading-progress`, scroll-linked, no JavaScript).
 * Pills are in-page links, so they work before hydration; the enhanced click
 * scrolls without leaving a hash. It sits under the site header and moves up
 * when the header hides (CSS `:has`, no state).
 */
export function LessonJumpNav({ sections, className }: { sections: LessonSectionLink[]; className?: string }) {
  const track = useRef<HTMLOListElement>(null);
  const [present, setPresent] = useState(sections);
  const [active, setActive] = useState(sections[0]?.id);
  const ids = sections.map((section) => section.id).join("|");

  // After paint, drop pills whose section did not render.
  useEffect(() => {
    const raf = window.requestAnimationFrame(() =>
      setPresent(sections.filter((section) => document.getElementById(section.id))),
    );
    return () => window.cancelAnimationFrame(raf);
    // Keyed on the id list: the caller rebuilds the array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  // The section crossing the upper third of the screen is the one being read.
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    for (const section of present) {
      const node = document.getElementById(section.id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [present]);

  // Keep the lit pill in view inside the track without moving the page.
  useEffect(() => {
    const list = track.current;
    const pill = active ? list?.querySelector<HTMLElement>(`[data-section="${active}"]`) : null;
    if (!list || !pill) return;
    list.scrollTo({
      left: pill.offsetLeft - (list.clientWidth - pill.offsetWidth) / 2,
      behavior: motionPaused() ? "auto" : "smooth",
    });
  }, [active]);

  const go = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const node = document.getElementById(id);
    if (!node) return;
    event.preventDefault();
    setActive(id);
    node.scrollIntoView({ behavior: motionPaused() ? "auto" : "smooth", block: "start" });
  };

  if (present.length === 0) return null;

  return (
    <nav aria-label="Lesson sections navigation" className={`lesson-jump sticky z-30 -mx-1 px-1 py-2 ${className ?? ""}`}>
      <div className="relative overflow-hidden rounded-full border border-border bg-popover shadow-card">
        <ol
          ref={track}
          className="flex items-center gap-1 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {present.map(({ id, label }) => (
            <li key={id} className="shrink-0">
              <a
                href={`#${id}`}
                data-section={id}
                aria-current={active === id ? "true" : undefined}
                onClick={(event) => go(event, id)}
                className={
                  active === id
                    ? "press block whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground"
                    : "press block whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted hover:text-foreground"
                }
              >
                {label}
              </a>
            </li>
          ))}
        </ol>
        <span className="reading-progress" aria-hidden="true" />
      </div>
    </nav>
  );
}
