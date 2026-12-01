"use client";

import { useRef, type CSSProperties, type FocusEvent, type ReactNode } from "react";
import { highlightPython } from "@/components/python-code";
import { clamp01, useScrollFrame } from "@/components/flow/use-scroll-frame";

export type LoopStep = {
  id: string;
  /** The line of the program this step is, for example `read(lesson.idea)`. */
  call: string;
  title: string;
  body: ReactNode;
  /** The real thing: an example, the Lab task, the quiz question. */
  show: ReactNode;
};

/** `--run` does not inherit (flow.css), so a write restyles this one element. */
function setRun(node: HTMLElement | null, value: number) {
  const run = clamp01(value).toFixed(3);
  if (node && node.style.getPropertyValue("--run") !== run) node.style.setProperty("--run", run);
}

/**
 * "How a lesson runs": on a wide screen the section holds still and scrolling
 * runs a five-line program. The pointer walks the lines, the text beside it
 * changes, and the real Lab task and quiz question rise onto the stage. The
 * steps are one ordinary list in reading order, so on a phone, without
 * JavaScript or with paused motion they simply follow one another. Layout is
 * CSS (flow.css, Story); this only writes which step is current and how far it
 * has run. Native scrolling throughout, and focus brings its step along.
 */
export function LessonLoop({ steps, header }: { steps: readonly LoopStep[]; header: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const last = useRef("");

  const pinned = () => (stage.current ? getComputedStyle(stage.current).position === "sticky" : false);

  useScrollFrame(() => {
    const node = root.current;
    if (!node || !stage.current) return;
    // Off screen nothing about it changes, so it costs the page nothing.
    const whole = node.getBoundingClientRect();
    const away = whole.bottom < -window.innerHeight || whole.top > window.innerHeight * 2;
    if (away && last.current) return;
    const rows = Array.from(node.querySelectorAll<HTMLElement>("[data-step]"));
    const marks = Array.from(node.querySelectorAll<HTMLElement>("[data-loop-line]"));
    let at = 0;
    if (pinned()) {
      const box = node.getBoundingClientRect();
      at = clamp01(-box.top / Math.max(1, box.height - window.innerHeight)) * steps.length;
    } else {
      // Not pinned: the step across the middle of the screen is the current one.
      const middle = window.innerHeight * 0.5;
      rows.forEach((row, index) => {
        const box = row.getBoundingClientRect();
        if (box.top <= middle) at = index + clamp01((middle - box.top) / Math.max(1, box.height));
      });
    }
    const current = Math.min(steps.length - 1, Math.floor(at));
    const key = at.toFixed(3);
    if (key === last.current) return;
    return () => {
      last.current = key;
      rows.forEach((row, index) => {
        const state = index < current ? "past" : index === current ? "now" : "next";
        if (row.dataset.state !== state) row.dataset.state = state;
        setRun(row.querySelector<HTMLElement>(".story-show"), at - index);
      });
      marks.forEach((mark, index) => {
        setRun(mark, at - index);
        if (index !== current) delete mark.dataset.mark;
        else if (mark.dataset.mark !== "now") mark.dataset.mark = "now";
      });
    };
  });

  /** Scrolls to the middle of a step's share of the section. */
  const go = (index: number) => {
    const node = root.current;
    if (!node) return;
    if (!pinned()) {
      node.querySelectorAll("[data-step]")[index]?.scrollIntoView({ block: "center" });
      return;
    }
    const box = node.getBoundingClientRect();
    const top = window.scrollY + box.top + ((index + 0.4) / steps.length) * (box.height - window.innerHeight);
    window.scrollTo({ top });
  };

  // Tab into a step that is not on the stage yet: bring it there.
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    const row = (event.target as Element).closest<HTMLElement>("[data-step]");
    if (row && row.dataset.state !== "now" && pinned()) go(Number(row.dataset.step));
  };

  return (
    <div ref={root} className="story" style={{ "--steps": steps.length } as CSSProperties}>
      <div ref={stage} className="story-stage">
        <div className="story-head">{header}</div>
        <div className="story-code code-window cm-s-PyLabs" role="group" aria-label="The loop every lesson follows">
          <p className="story-file">
            <span>every_lesson.py</span>
          </p>
          <div className="code-line whitespace-pre">{highlightPython("for lesson in course:")}</div>
          {steps.map((step, index) => (
            <button
              key={step.id}
              type="button"
              className="code-line story-line whitespace-pre"
              data-loop-line
              data-mark={index === 0 ? "now" : undefined}
              onClick={() => go(index)}
              aria-label={`${step.call}: ${step.title}`}
            >
              {highlightPython(`    ${step.call}`)}
              <span className="go-mark" aria-hidden="true" />
            </button>
          ))}
        </div>
        <ol className="story-steps" role="list" aria-label="How a lesson runs" onFocus={onFocus}>
          {steps.map((step, index) => (
            <li key={step.id} className="story-step" data-step={index} data-state={index === 0 ? "now" : "next"}>
              <div className="story-text">
                <p className="story-call font-mono text-code text-primary-text">{step.call}</p>
                <h3 className="text-subtitle">{step.title}</h3>
                <p className="max-w-xl text-lede text-muted-foreground">{step.body}</p>
              </div>
              <div className="story-show">{step.show}</div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
