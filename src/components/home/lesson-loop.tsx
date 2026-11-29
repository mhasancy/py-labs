"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMotionPaused } from "@/components/motion";
import { CodeWindow, type CodeLine } from "@/components/run-it/code-window";
import { cn } from "@/lib/utils";

export type LoopStep = {
  id: string;
  /** The line of the program this step is, for example `read(lesson.idea)`. */
  call: string;
  title: string;
  body: ReactNode;
  /** The real thing: an example, the Lab task, the quiz question. */
  show: ReactNode;
};

/**
 * "How a lesson runs": a four-line loop stays in view while its steps scroll
 * past, and the pointer moves to the line whose step is in the middle of the
 * screen. The steps are plain sections in order, so without scrolling, without
 * JavaScript or with paused motion everything is there and readable; the
 * program then stands with no pointer. Native scrolling throughout.
 */
export function LessonLoop({ steps, header }: { steps: readonly LoopStep[]; header: ReactNode }) {
  const paused = useMotionPaused();
  const [active, setActive] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const root = list.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-step]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      // A band across the middle of the screen picks the current step.
      { rootMargin: "-40% 0px -55% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  const lines: CodeLine[] = [
    "for lesson in course:",
    ...steps.map((step, index): CodeLine => ({ text: `    ${step.call}`, mark: active === index ? "now" : undefined })),
  ];

  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <div className="space-y-8 lg:sticky lg:top-[calc(var(--nav-h)+2rem)]">
          {header}
          <CodeWindow
            file="every_lesson.py"
            label="The loop every lesson follows"
            lines={lines}
            className={cn("max-lg:hidden", paused ? null : "[&_.code-line]:transition-colors")}
          />
        </div>
      </div>
      <ol ref={list} className="lg:col-span-7" aria-label="How a lesson runs">
        {steps.map((step, index) => (
          <li
            key={step.id}
            data-step={index}
            className="border-t border-border py-8 first:border-t-0 first:pt-0 sm:py-12 lg:flex lg:min-h-[62vh] lg:flex-col lg:justify-center"
          >
            <p className="font-mono text-code text-primary-text">{step.call}</p>
            <h3 className="mt-2 text-title">{step.title}</h3>
            <p className="mt-2 max-w-xl text-base leading-relaxed text-muted-foreground">{step.body}</p>
            <div className="mt-6">{step.show}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
