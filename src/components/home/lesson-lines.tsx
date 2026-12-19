"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "@/components/link";
import { useMotionPaused } from "@/components/motion";

export type LessonLine = { id: string; title: string; href: string; done: boolean };
export type LessonLinesCourse = { id: string; modules: readonly { id: string; title: string; lessons: readonly LessonLine[] }[] };

/** Bar width in percent for a line of text, as the shared Minimap draws it. */
const width = (text: string) => Math.round(Math.min(96, 16 + text.length * 2.1));
/** Where each course's crest starts, so the three never run in step (as on the signed-out field). */
const OFFSET = [5, 0, 3];

/**
 * The signed-in hero's three courses as minimap lines, a little larger than
 * the shared Minimap. A crest keeps running down each course, and a mouse can
 * point at a lesson line to read its name and press it to open the lesson.
 * The lines repeat what the page writes out elsewhere, so they stay hidden
 * from assistive technology and out of the tab order; touch leaves them a
 * picture. The crest runs only while the lines are on screen, the tab is
 * visible and motion is not paused or reduced (`lesson-lines` in flow.css).
 */
export function LessonLines({ courses, nextId }: { courses: readonly LessonLinesCourse[]; nextId?: string }) {
  const paused = useMotionPaused();
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const node = box.current;
    if (!node || paused) {
      setLive(false);
      return;
    }
    let seen = false;
    const sync = () => setLive(seen && !document.hidden);
    const observer = new IntersectionObserver((entries) => {
      seen = entries.some((entry) => entry.isIntersecting);
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);

  return (
    <div
      ref={box}
      className="lesson-lines grid grid-cols-3 gap-5"
      // The longest course in rows (a module name and each lesson), so the lines fit the screen's height.
      style={{ "--rows": Math.max(1, ...courses.map((course) => course.modules.reduce((sum, unit) => sum + 1 + unit.lessons.length, 0))) } as CSSProperties}
      data-live={live || undefined}
      aria-hidden="true"
    >
      {courses.map((course, c) => {
        let row = OFFSET[c % OFFSET.length];
        return (
          <div key={course.id} className="minimap">
            {course.modules.map((unit) => (
              <div key={unit.id} className="minimap">
                <span className="mm-head" style={{ "--w": width(unit.title), "--i": row++ } as CSSProperties} />
                {unit.lessons.map((lesson) => (
                  <Link
                    key={lesson.id}
                    href={lesson.href}
                    prefetch={false}
                    tabIndex={-1}
                    className="mm-bar mm-lesson ll-line"
                    data-state={lesson.done ? "done" : lesson.id === nextId ? "now" : undefined}
                    data-title={lesson.title}
                    style={{ "--w": width(lesson.title), "--i": row++ } as CSSProperties}
                  />
                ))}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
