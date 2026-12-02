"use client";

import { useRef, useState, type ReactNode } from "react";
import { Check, MousePointer2, Play, RotateCcw } from "lucide-react";
import { clamp01, useScrollFrame } from "@/components/flow/use-scroll-frame";
import { highlightPython } from "@/components/python-code";

const FIRST = "scores = [72, 88, 95]";
const BUG_HEAD = "average = sum(scores) / len(score";
const LAST = 'print(f"Average: {average:.1f}")';
const SOURCE = [FIRST, `${BUG_HEAD})`, LAST] as const;
const LENGTH = SOURCE.reduce((total, line) => total + line.length, 0);

/** What CPython prints for the program as typed: a real traceback, not a drawing of one. */
const TRACEBACK = [
  "Traceback (most recent call last):",
  '  File "main.py", line 2, in <module>',
  `    ${BUG_HEAD})`,
  `${" ".repeat(32)}^^^^^`,
  "NameError: name 'score' is not defined. Did you mean: 'scores'?",
] as const;
const OUTPUT = "Average: 85.0";
const TESTS = ["Prints Average: 85.0", "Uses sum()", "Uses len()"] as const;

const STEPS = [
  { title: "Write it", body: "The editor is in the lesson. You type the lines yourself." },
  { title: "Run it", body: "Real CPython runs in the page and answers at once." },
  { title: "Read the error", body: "The last line says what went wrong. Line 2 is where." },
  { title: "Fix it", body: "One letter is missing. Type it and run it again." },
  { title: "Pass", body: "The tests say what is right, and your ID keeps the result." },
] as const;

/** Where in the scroll each beat happens, 0 to 1. */
const AT = { type: [0.03, 0.34], reach: [0.36, 0.43], run: 0.44, trace: [0.48, 0.58], read: 0.58, fix: 0.7, again: [0.72, 0.78], rerun: 0.79, out: 0.83, tests: [0.86, 0.95] } as const;

type Frame = {
  /** Characters of the program typed so far. */
  typed: number;
  step: number;
  running: boolean;
  pressed: boolean;
  trace: number;
  marked: boolean;
  fixed: boolean;
  out: boolean;
  tests: number;
};

const between = (p: number, [from, to]: readonly [number, number]) => clamp01((p - from) / (to - from));

export function frameAt(p: number): Frame {
  const fixed = p >= AT.fix;
  return {
    typed: Math.round(between(p, AT.type) * LENGTH),
    step: p < AT.reach[0] ? 0 : p < AT.trace[0] ? 1 : p < AT.fix - 0.03 ? 2 : p < AT.out ? 3 : 4,
    running: (p >= AT.run && p < AT.trace[0]) || (p >= AT.rerun && p < AT.out),
    pressed: (p >= AT.run - 0.01 && p < AT.run + 0.02) || (p >= AT.rerun - 0.01 && p < AT.rerun + 0.02),
    trace: p >= AT.rerun ? 0 : Math.ceil(between(p, AT.trace) * TRACEBACK.length),
    marked: p >= AT.read && p < AT.rerun,
    fixed,
    out: p >= AT.out,
    tests: Math.floor(between(p, AT.tests) * TESTS.length + 0.001),
  };
}

const REST = frameAt(1);

/**
 * Write, run, read, fix, pass: a program that types itself as the page scrolls.
 * The cursor reaches for Run, Python answers with a traceback, the pointer marks
 * the line, the missing letter is typed and the tests pass. Scrolling back
 * untypes it. The server HTML and paused motion show the finished program with
 * every step listed beside it, so the story is readable without moving at all.
 */
export function WriteRunFix({ header }: { header: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<Frame>(REST);
  const [live, setLive] = useState(false);
  const at = useRef(1);
  const cursor = useRef<SVGSVGElement>(null);
  const seen = useRef(false);

  useScrollFrame(() => {
    const node = root.current;
    if (!node || !stage.current) return;
    const box = node.getBoundingClientRect();
    // Off screen nothing about it changes, so it costs the page nothing.
    const away = box.bottom < -window.innerHeight || box.top > window.innerHeight * 2;
    if (away && seen.current) return;
    const pinned = getComputedStyle(stage.current).position === "sticky";
    const p = pinned ? clamp01(-box.top / Math.max(1, box.height - window.innerHeight)) : 1;
    const reach = p < AT.fix ? between(p, AT.reach) : between(p, AT.again);
    const leave = p < AT.fix ? between(p, [AT.trace[0], AT.read]) : between(p, AT.tests);
    const near = (reach * (1 - leave)).toFixed(3);
    const next = frameAt(p);
    return () => {
      seen.current = true;
      at.current = p;
      if (pinned !== live) setLive(pinned);
      const node = cursor.current;
      if (node && node.style.getPropertyValue("--reach") !== near) node.style.setProperty("--reach", near);
      setFrame((current) => ((Object.keys(next) as (keyof Frame)[]).every((key) => current[key] === next[key]) ? current : next));
    };
  });

  /** Run does what it says: it takes the page to the next answer. At the end it starts the story again. */
  const run = () => {
    const node = root.current;
    if (!node) return;
    const p = at.current;
    const goal = p < AT.read ? AT.read + 0.02 : p < AT.tests[1] ? AT.tests[1] + 0.02 : 0;
    const top = window.scrollY + node.getBoundingClientRect().top;
    window.scrollTo({ top: top + goal * (node.offsetHeight - window.innerHeight), behavior: "smooth" });
  };
  const finished = frame.tests === TESTS.length;

  let left = frame.typed;
  const lines = SOURCE.map((line, index) => {
    const shown = line.slice(0, Math.max(0, left));
    const here = live && frame.typed < LENGTH && left >= 0 && (left < line.length || index === SOURCE.length - 1);
    left -= line.length;
    const done = shown.length === line.length;
    const second = index === 1 && done;
    const caret = here || (live && second && frame.step === 3 && !frame.out);
    return (
      <div
        key={line}
        className="code-line whitespace-pre"
        data-mark={second && frame.marked ? (frame.fixed ? "focus" : "bug") : undefined}
      >
        {second ? (
          <>
            {highlightPython(BUG_HEAD)}
            {frame.fixed ? <span className={live ? "wrf-letter" : undefined}>s</span> : null}
            {caret ? <span className="caret" aria-hidden="true" /> : null}
            {highlightPython(")")}
          </>
        ) : (
          <>
            {highlightPython(shown)}
            {caret ? <span className="caret" aria-hidden="true" /> : null}
          </>
        )}
      </div>
    );
  });

  return (
    <div ref={root} className="wrf">
      <div ref={stage} className="wrf-stage">
        <div className="wrf-copy">
          {header}
          <ol className="wrf-steps" role="list" aria-label="How practice goes">
            {STEPS.map((step, index) => (
              <li key={step.title} data-state={!live ? "rest" : index < frame.step ? "past" : index === frame.step ? "now" : "next"}>
                <p className="wrf-step-title">{step.title}</p>
                <p className="wrf-step-body">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="wrf-window code-window cm-s-PyLabs" role="group" aria-label="main.py, a program that is run and fixed">
          <p className="sr-only">
            A program with a misspelled name is run. The traceback names line 2, the missing letter is added and every test passes.
          </p>
          <div className="wrf-bar">
            <span>main.py</span>
            {live ? (
              <button type="button" className="wrf-run" onClick={run} data-pressed={frame.pressed || undefined} data-running={frame.running || undefined}>
                {finished ? <RotateCcw size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
                {finished ? "Start again" : frame.running ? "Running" : "Run"}
                <MousePointer2 ref={cursor} className="wrf-cursor" size={22} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="wrf-code" aria-hidden="true">{lines}</div>
          <div className="wrf-terminal" aria-hidden="true">
            {frame.running ? <p className="wrf-running">Running main.py</p> : null}
            {TRACEBACK.slice(0, frame.trace).map((line, index) => (
              <p key={index} className={index === TRACEBACK.length - 1 ? "wrf-error" : undefined} data-read={(index === TRACEBACK.length - 1 && frame.marked) || undefined}>
                {line}
              </p>
            ))}
            {frame.out ? <p className="wrf-out">{OUTPUT}</p> : null}
            {!frame.running && frame.trace === 0 && !frame.out ? (
              <p className="wrf-idle">{">>> "}<span className="caret" aria-hidden="true" /></p>
            ) : null}
          </div>
          <ul className="wrf-tests" aria-hidden="true">
            {TESTS.map((test, index) => (
              <li key={test} data-pass={index < frame.tests || undefined}>
                <span className="wrf-tick">
                  <Check size={13} aria-hidden="true" />
                </span>
                {test}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
