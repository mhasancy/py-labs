"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { motionPaused } from "@/components/motion/preferences";
import { CheckCircle2 } from "lucide-react";
import type { LessonSectionLink } from "./section";
import { useActivityProgress } from "./activities/progress";

/**
 * The lesson's sticky section bar (R4, Run it): one pill per section that
 * exists, the one being read lit, with no line along the bottom (owner
 * review 2026-11-27: it read as a stray border once the bar stuck). Pills are in-page links, so they work before hydration; the enhanced click
 * scrolls without leaving a hash. It sits under the site header and moves up
 * when the header hides (CSS `:has`, no state).
 */
export function LessonJumpNav({
  sections,
  observe,
  className,
}: {
  sections: LessonSectionLink[];
  /**
   * Every section on the page, pills or not. Watching them all means a section
   * without a pill (Syntax, Examples...) lights no pill, instead of leaving the
   * previous one (Notes) lit while the reader is somewhere else.
   */
  observe?: string[];
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState(sections);
  const [active, setActive] = useState(sections[0]?.id);
  const ids = sections.map((section) => section.id).join("|");
  const watched = (observe ?? []).join("|");
  const progress = useActivityProgress();
  const doneCount = progress ? progress.ids.filter((id) => progress.done.has(id)).length : 0;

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
    const targets = new Set([...present.map((section) => section.id), ...(watched ? watched.split("|") : [])]);
    for (const id of targets) {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [present, watched]);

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
        <div className="flex items-center">
          <div
            ref={track}
            className={`min-w-0 flex-1 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
              // Fade both edges, so a pill scrolled past either end fades out instead of being cut mid-word.
              progress
                ? "[mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-2rem),transparent)]"
                : "[mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)]"
            }`}
          >
            {/* Spread the pills evenly when they fit; scroll from the start when they do not. */}
            {/* Edge padding matches the fades, so the first and last pills are fully visible at either end. */}
            <ol className={`flex w-max min-w-full items-center justify-around gap-1 pl-6 ${progress ? "pr-8" : "pr-6"}`}>
              {present.map(({ id, label }) => {
                const finished = progress?.done.has(id) ?? false;
                return (
                  <li key={id} className="shrink-0">
                    <a
                      href={`#${id}`}
                      data-section={id}
                      aria-current={active === id ? "true" : undefined}
                      onClick={(event) => go(event, id)}
                      className={`press flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs ${
                        active === id
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "font-medium text-muted-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {finished ? (
                        <CheckCircle2 className={`pop-in h-3 w-3 ${active === id ? "" : "text-success-text"}`} aria-label="Done:" />
                      ) : null}
                      {label}
                    </a>
                  </li>
                );
              })}
            </ol>
          </div>
          {progress ? (
            <span
              className={`ml-1 mr-1.5 shrink-0 rounded-full border px-2.5 py-1 font-mono text-2xs font-semibold ${
                doneCount === progress.ids.length ? "border-success-border bg-success-subtle text-success-text" : "border-border bg-muted text-muted-foreground"
              }`}
              aria-live="polite"
              data-testid="activity-progress"
            >
              {doneCount === progress.ids.length ? "All done!" : `${doneCount}/${progress.ids.length} done`}
            </span>
          ) : null}
        </div>
      </div>
    </nav>
  );
}
