"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { motionPaused } from "@/components/motion/preferences";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LessonSectionLink } from "./section";
import { useActivityProgress } from "./activities/progress";

/**
 * The lesson's section list: a rail beside the text from `xl`, a sticky row
 * under the header below that. The section being read carries the pointer, a
 * finished activity carries a tick. Entries are in-page links, so they work
 * before hydration; the enhanced click scrolls without leaving a hash. The row
 * has no line along its bottom (owner review 2026-11-27). It moves up when the
 * site header hides (CSS `:has`, no state).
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
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          // Back at the lesson head: the pointer returns to the first section.
          setActive(entry.target.tagName === "HEADER" ? present[0]?.id : entry.target.id);
        }
      },
      { rootMargin: "-25% 0px -65% 0px" },
    );
    const targets = new Set([...present.map((section) => section.id), ...(watched ? watched.split("|") : [])]);
    for (const id of targets) {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    }
    const head = document.querySelector(".lesson-grid > .page-head");
    if (head) observer.observe(head);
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
    <nav
      aria-label="Lesson sections navigation"
      className={cn(
        "lesson-jump sticky z-(--layer-sticky) -mx-(--gutter) bg-background px-(--gutter)",
        "xl:z-0 xl:mx-0 xl:max-h-[calc(100dvh-var(--nav-h)-2rem)] xl:overflow-y-auto xl:px-0",
        className,
      )}
    >
      <div ref={track} className="max-xl:scroll-cue max-xl:[scrollbar-width:none] max-xl:[&::-webkit-scrollbar]:hidden">
        <ol className="flex w-max items-center gap-block max-xl:pr-block xl:w-full xl:flex-col xl:items-stretch xl:gap-0">
          {present.map(({ id, label }) => {
            const finished = progress?.done.has(id) ?? false;
            return (
              <li key={id} className="shrink-0">
                <a
                  href={`#${id}`}
                  data-section={id}
                  aria-current={active === id ? "true" : undefined}
                  onClick={(event) => go(event, id)}
                  className="rail-link gap-2 whitespace-nowrap max-xl:min-h-12 xl:whitespace-normal"
                >
                  {label}
                  {finished ? <Check className="pop-in size-3.5 shrink-0 text-success-text" aria-label="done" /> : null}
                </a>
              </li>
            );
          })}
          {progress ? (
            <li className="shrink-0 xl:mt-3 xl:pl-4">
              <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite" data-testid="activity-progress">
                {doneCount === progress.ids.length ? "All done" : `${doneCount}/${progress.ids.length} done`}
              </span>
            </li>
          ) : null}
        </ol>
      </div>
    </nav>
  );
}
