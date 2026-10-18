"use client";

/**
 * The frame every lesson view shares: the header card and the sticky section
 * bar, taken from the Introduction to Python lesson. Lesson views keep their
 * own body sections and pass the section list in.
 */
import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock, GraduationCap, ListChecks } from "lucide-react";
import type { LessonSummary } from "@/lib/assessment-contract";

export type JumpSection = { id: string; label: string };

const pad = (n: number) => String(n).padStart(2, "0");

/** Scroll to a lesson section, leaving room for the site header and the jump bar. */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const siteNavHidden = document.getElementById("navigation")?.getAttribute("data-nav-hidden") === "true";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const top = el.getBoundingClientRect().top + window.scrollY - (siteNavHidden ? 60 : 110);
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
}

export function LessonHeader({ lesson, sections }: { lesson: LessonSummary; sections: JumpSection[] }) {
  const learn = lesson.learn ?? [];
  return (
    <>
      {/* The jump bar below supplies this card's bottom border and radius. */}
      <header className="rounded-3xl border border-primary-border bg-gradient-to-b from-primary-subtle via-card to-card p-6 pb-4 sm:p-9 sm:pb-4 space-y-6 shadow-xs rounded-b-none border-b-0 mb-0">
        <div className="space-y-3">
          {lesson.moduleNumber && lesson.lessonNumber ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-subtle px-3.5 py-1 text-xs font-semibold text-primary-text font-mono">
              <BookOpen size={13} />
              MODULE {pad(lesson.moduleNumber)} · LESSON {pad(lesson.lessonNumber)}
            </div>
          ) : null}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            {lesson.title}
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed max-w-3xl">{lesson.summary}</p>
        </div>

        {learn.length > 0 ? (
          <div className="space-y-2 pt-1">
            <h2 className="text-sm font-semibold text-foreground">What you will learn</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {learn.map((title) => (
                <div
                  key={title}
                  className="rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-2xs hover:border-primary-border transition-colors"
                >
                  <div className="flex items-start gap-2 text-primary-text font-semibold text-sm">
                    <Check size={16} className="text-primary-text shrink-0 mt-0.5" />
                    <span>{title}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <p className="flex flex-wrap items-center justify-between gap-y-1 gap-x-4 text-sm text-muted-foreground border-y border-border-subtle py-3">
          <span className="inline-flex items-center gap-1.5">
            <Clock size={14} className="text-primary-text" /> About {lesson.minutes} minutes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap size={14} className="text-primary-text" />{" "}
            {(lesson.moduleNumber ?? 1) <= 3 ? "Beginner friendly" : "Builds on earlier lessons"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ListChecks size={14} className="text-primary-text" /> {lesson.quizCount}-question quiz at the end
          </span>
        </p>
      </header>

      <LessonJumpNav sections={sections} />
    </>
  );
}

/** Sticky pill track with scroll-spy. Arrows show only on the side that has more pills. */
export function LessonJumpNav({ sections }: { sections: JumpSection[] }) {
  const track = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  // A view may list a section it only renders when its data exists; drop pills with no target.
  const [present, setPresent] = useState(sections);
  const [stuck, setStuck] = useState(false);
  const [active, setActive] = useState(sections[0]?.id);
  const [siteNavHidden, setSiteNavHidden] = useState(false);
  const [more, setMore] = useState({ left: false, right: false });

  const sectionIds = sections.map((section) => section.id).join("|");
  useEffect(() => {
    // After paint, so conditional sections have rendered.
    const raf = window.requestAnimationFrame(() =>
      setPresent(sections.filter((section) => document.getElementById(section.id))),
    );
    return () => window.cancelAnimationFrame(raf);
    // Keyed on the id list: views rebuild the array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionIds]);

  // Follow the site header's hide state and highlight the section in view.
  useEffect(() => {
    const header = document.getElementById("navigation");
    const sync = () => setSiteNavHidden(header?.getAttribute("data-nav-hidden") === "true");
    sync();
    const observer = header ? new MutationObserver(sync) : null;
    observer?.observe(header!, { attributes: true, attributeFilter: ["data-nav-hidden"] });

    let raf = 0;
    const onScroll = () => {
      const n = navRef.current;
      if (n) setStuck(n.getBoundingClientRect().top <= parseFloat(getComputedStyle(n).top) + 1);
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        raf = 0;
        sync();
        const y = window.scrollY + 120;
        for (let i = present.length - 1; i >= 0; i--) {
          const el = document.getElementById(present[i].id);
          if (el && el.getBoundingClientRect().top + window.scrollY <= y) {
            setActive(present[i].id);
            break;
          }
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, [present]);

  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const update = () =>
      setMore({ left: t.scrollLeft > 1, right: t.scrollLeft + t.clientWidth < t.scrollWidth - 1 });
    update();
    t.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(t);
    return () => {
      t.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [present]);

  // Keep the active pill in view inside the track without moving the page.
  useEffect(() => {
    const t = track.current;
    const pill = active ? document.getElementById(`jump-tab-${active}`) : null;
    if (!t || !pill) return;
    t.scrollTo({ left: pill.offsetLeft - (t.clientWidth - pill.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  const goTo = (id: string) => {
    setActive(id);
    scrollToSection(id);
  };

  const nudge = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * 240, behavior: "smooth" });
  const arrow =
    "hidden sm:flex absolute z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-xs hover:bg-muted hover:text-foreground cursor-pointer transition-all";

  return (
    <nav
      ref={navRef}
      aria-label="Lesson sections navigation"
      // At rest this is the bottom of the header card (same fill, border, radius); once stuck only the pills float.
      className={`sticky z-30 pt-2 pb-6 sm:pb-9 px-6 sm:px-9 pointer-events-none rounded-b-3xl border border-t-0 transition-[top] duration-300 ${
        siteNavHidden ? "top-0" : "top-14"
      } ${stuck ? "border-transparent bg-transparent" : "border-primary-border bg-card shadow-xs"}`}
    >
      <div className="relative flex items-center pointer-events-auto">
        {more.left && (
          <button type="button" aria-label="Scroll navigation left" onClick={() => nudge(-1)} className={`${arrow} -left-2`}>
            <ChevronLeft size={14} />
          </button>
        )}
        <div
          ref={track}
          className="relative w-full rounded-2xl border border-border bg-card p-1.5 shadow-xs flex items-center justify-between gap-1.5 overflow-x-auto scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {present.map(({ label, id }) => (
            <button
              key={id}
              type="button"
              id={`jump-tab-${id}`}
              aria-current={active === id ? "true" : undefined}
              onClick={() => goTo(id)}
              className={`shrink-0 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                active === id
                  ? "border-primary bg-primary text-primary-foreground shadow-xs font-semibold"
                  : "border-border-subtle bg-muted text-muted-foreground hover:border-border hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {more.right && (
          <button type="button" aria-label="Scroll navigation right" onClick={() => nudge(1)} className={`${arrow} -right-2`}>
            <ChevronRight size={14} />
          </button>
        )}
      </div>
    </nav>
  );
}
