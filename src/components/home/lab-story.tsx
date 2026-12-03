"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMotionPaused } from "@/components/motion";
import { cn } from "@/lib/utils";
import { FixItDemo, type FixItStep } from "./fix-it-demo";

const STEPS: { title: string; body: ReactNode; shows: FixItStep }[] = [
  {
    title: "Read the task",
    body: "Add up the even numbers. The correct answer is 30, but the program prints 15.",
    shows: 0,
  },
  {
    title: "Trace the condition",
    body: "Line 5 checks for a remainder of 1. Only the odd numbers pass that test.",
    shows: 1,
  },
  {
    title: "Change the condition",
    body: (
      <>
        Change <code className="font-mono text-code text-syn-fg">n % 2 == 1</code> to{" "}
        <code className="font-mono text-code text-syn-fg">n % 2 == 0</code> to select the even numbers.
      </>
    ),
    shows: 2,
  },
  {
    title: "Run the checks",
    body: "The repaired loop prints 30 and passes all three checks.",
    shows: 4,
  },
];

export function LabStory() {
  const paused = useMotionPaused();
  const [selected, setSelected] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const current = selected ?? (paused ? 0 : scrolled);

  useEffect(() => {
    const root = list.current;
    if (paused || !root || typeof IntersectionObserver === "undefined") return;
    const wide = window.matchMedia("(min-width: 64rem)");
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-step]"));
    let observer: IntersectionObserver | undefined;
    const observeSteps = () => {
      observer?.disconnect();
      if (!wide.matches) return;
      const viewportHeight = window.innerHeight;
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries.findLast((item) => item.isIntersecting);
          if (!entry) return;
          const index = items.findIndex((item) => item === entry.target);
          if (index < 0) return;
          setScrolled(index);
          if (!root.contains(document.activeElement)) setSelected(null);
        },
        { rootMargin: `-${Math.round(viewportHeight * 0.36)}px 0px -${Math.round(viewportHeight * 0.44)}px 0px` },
      );
      items.forEach((item) => observer?.observe(item));
    };
    observeSteps();
    window.addEventListener("resize", observeSteps);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", observeSteps);
    };
  }, [paused]);

  return (
    <div className="home-lab-story grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
      <ol ref={list} className="grid grid-cols-4 gap-2 lg:block lg:space-y-5" aria-label="Debugging steps">
        {STEPS.map((step, index) => (
          <li key={step.title} data-step={index} className="min-w-0 lg:flex lg:items-center">
            <div
              className={cn(
                "w-full rounded-lg border transition-colors duration-(--motion-quick) ease-crisp",
                current === index ? "border-primary-border bg-primary-subtle" : "border-border bg-background hover:bg-muted",
              )}
            >
              <button
                type="button"
                aria-controls="home-lab-panel"
                aria-pressed={current === index}
                aria-describedby={`home-lab-step-${index}`}
                onClick={() => setSelected(index)}
                className="press flex min-h-11 w-full items-center justify-center gap-3 rounded-lg px-3 text-left lg:justify-start lg:px-5"
              >
                <span className="font-mono text-sm font-medium text-primary-text">{String(index + 1).padStart(2, "0")}</span>
                <span className="sr-only text-lg font-semibold leading-snug lg:not-sr-only">{step.title}</span>
              </button>
              <p id={`home-lab-step-${index}`} className="hidden pb-4 pl-12 pr-5 text-sm leading-relaxed text-muted-foreground lg:block">
                {step.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <div className="min-w-0 lg:sticky lg:top-[calc(var(--nav-h)+1.5rem)] lg:self-start">
        <div id="home-lab-panel" className="space-y-4">
          <div className="min-h-24 lg:hidden">
            <h3 className="text-lg font-semibold">{STEPS[current].title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{STEPS[current].body}</p>
          </div>
          <FixItDemo step={STEPS[current].shows} />
        </div>
      </div>
    </div>
  );
}
