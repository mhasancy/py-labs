"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMotionPaused } from "@/components/motion";
import { cn } from "@/lib/utils";
import { FIX_IT_DONE, FixItDemo, type FixItStep } from "./fix-it-demo";

const STEPS: { title: string; body: ReactNode; shows: FixItStep }[] = [
  {
    title: "Read the task",
    body: "It should add up the even numbers and print 30. It prints 15.",
    shows: 0,
  },
  {
    title: "Find the line",
    body: "Odd numbers pass the test on line 5, so they are added instead.",
    shows: 1,
  },
  {
    title: "Change one character",
    body: (
      <>
        <code className="font-mono text-code">n % 2 == 1</code> becomes{" "}
        <code className="font-mono text-code">n % 2 == 0</code>.
      </>
    ),
    shows: 2,
  },
  {
    title: "Run it, pass the tests",
    body: "Real CPython runs it in the page. Practice is saved; it earns no XP, quizzes do.",
    shows: 4,
  },
];

/**
 * "A Lab for every lesson": four steps scroll past while the Lab window stays
 * in view (sticky from `lg`) and shows the step in the middle of the screen.
 * The server, small screens without scrolling and paused motion show the
 * solved window; the steps read in order as plain text either way.
 */
export function LabStory() {
  const paused = useMotionPaused();
  const [active, setActive] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const root = list.current;
    if (paused || !root || typeof IntersectionObserver === "undefined") return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-step]"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(Number((entry.target as HTMLElement).dataset.step));
            setPicked(null);
          }
        }
      },
      // A band across the middle of the screen picks the current step.
      { rootMargin: "-45% 0px -45% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => {
      observer.disconnect();
      setActive(null);
    };
  }, [paused]);

  const current = picked ?? (paused ? null : active);
  const shown: FixItStep = current === null ? FIX_IT_DONE : STEPS[current].shows;

  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
      <ol ref={list} className="space-y-4 lg:col-span-5 lg:space-y-0 lg:py-[20vh]" aria-label="Solving a Fix it task">
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            data-step={index}
            data-active={current === index ? "true" : undefined}
            className={cn(
              "rounded-xl border border-border p-5 transition-colors duration-(--motion-quick) ease-crisp lg:min-h-[45vh] lg:border-0 lg:border-l-2 lg:rounded-none lg:py-6",
              current === index && "border-primary-border lg:border-primary",
            )}
          >
            <p className="font-mono text-xs text-primary-text">Step {index + 1}</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="lg:col-span-7">
        <div className="space-y-3 lg:sticky lg:top-[calc(var(--nav-h)+2rem)]">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a step in the example">
            {STEPS.map((step, index) => (
              <button key={step.title} type="button" aria-label={`Step ${index + 1}: ${step.title}`}
                aria-pressed={current === index || (current === null && index === STEPS.length - 1)}
                onClick={() => setPicked(index)}
                className="press min-h-11 rounded-lg border border-border px-3 font-mono text-xs aria-pressed:border-primary-border aria-pressed:bg-primary-subtle aria-pressed:text-primary-text">
                Step {index + 1}
              </button>
            ))}
          </div>
          <FixItDemo step={shown} />
        </div>
      </div>
    </div>
  );
}
