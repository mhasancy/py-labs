"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, SkipForward, Undo2 } from "lucide-react";
import { useMotionPaused } from "@/components/motion";
import { highlightPython } from "@/components/python-code";
import { Pointer } from "@/components/run-it/section-head";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

const NUMBERS = [3, 8, 5, 12] as const;
type Remainder = 0 | 1;

type Row = { n: number; rest: number; total: number | null };
export type TraceStep = {
  /** 1-based line the pointer is on: the line that has just run. */
  line: number;
  /** What the line did, beside it. */
  value: string;
  rows: Row[];
  output: string | null;
};

/**
 * Every state of the program, in order: what a learner writes down when they
 * trace it by hand. Worked out from the same rules Python follows; nothing is
 * executed on the page, so the hero needs no interpreter.
 */
export function traceSteps(remainder: Remainder): TraceStep[] {
  const steps: TraceStep[] = [];
  const rows: Row[] = [];
  const push = (line: number, value: string, output: string | null = null) =>
    steps.push({ line, value, rows: rows.map((row) => ({ ...row })), output });
  let total = 0;
  push(1, "four numbers");
  push(2, "total is 0");
  for (const n of NUMBERS) {
    rows.push({ n, rest: n % 2, total: null });
    push(3, `n is ${n}`);
    const take = n % 2 === remainder;
    push(4, take ? `${n % 2} == ${remainder}, so go in` : `${n % 2} == ${remainder}? no, skip`);
    if (take) {
      total += n;
      rows[rows.length - 1].total = total;
      push(5, `total is ${total}`);
    } else {
      rows[rows.length - 1].total = total;
    }
  }
  push(6, "done", String(total));
  return steps;
}

const PROGRAM = ["numbers = [3, 8, 5, 12]", "total = 0", "for n in numbers:", "    if n % 2 == 0:", "        total += n", "print(total)"] as const;

/** What is on the screen after a key, and how long the hand rests before the next one. */
type Key = { text: string; wait: number };

/**
 * The program being written by a person: uneven keys, a breath after a colon
 * and at the end of a line, an editor that indents by itself, and one slip
 * ("nubmers") that is seen, deleted and typed again. The rhythm is worked out
 * from the position, so it is the same every time.
 */
export function writeKeys(program: readonly string[]): Key[] {
  const keys: Key[] = [];
  let text = "";
  const put = (next: string, wait: number) => {
    text = next;
    keys.push({ text, wait });
  };
  const beat = () => 30 + ((keys.length * 37) % 41);
  const type = (part: string) => {
    for (const char of part) {
      const breath = char === " " ? 22 : char === "," ? 60 : char === ":" || char === "]" ? 110 : 0;
      put(text + char, beat() + breath);
    }
  };
  put("", 450);
  program.forEach((line, index) => {
    const code = line.trimStart();
    const indent = line.length - code.length;
    if (index > 0) {
      const before = program[index - 1];
      // After a colon the editor indents one step further; otherwise it keeps the depth.
      let depth = before.length - before.trimStart().length + (before.endsWith(":") ? 4 : 0);
      put(`${text}\n${" ".repeat(depth)}`, 260 + beat() * 3);
      while (depth > indent) {
        depth -= 4;
        put(text.slice(0, -4), 150);
      }
    }
    const slip = code.indexOf("numbers:");
    if (slip < 0) return type(code);
    type(code.slice(0, slip));
    type("nubm");
    put(text, 420);
    put(text.slice(0, -1), 110);
    put(text.slice(0, -1), 170);
    type("mbers:");
  });
  put(text, 700);
  return keys;
}
const KEYS = writeKeys(PROGRAM);
/** Steps after the program has been written, from line 1 to the end. */
const AFTER_WRITING_MS = 460;

/** Where the server HTML rests: partway through, with two rows written. */
const START_AT = 8;
/** Automatic steps after load: six at this pace stay inside five seconds. */
const AUTO_MS = 760;

/**
 * The hero of Home: a program traced one line at a time. The pointer moves to
 * the line that ran, the line says what it did, and the table fills in. Press
 * Step, go Back, or change the 0 on line 4 and trace it again. When it is
 * scrolled to, the program is first written key by key, then walked to the end
 * once. "Skip typing" and any press take over. A window already on screen when
 * the page opens is left written, and reduced or paused motion rests on the
 * finished trace. The server HTML holds the whole program.
 */
export function TraceDemo({ className }: { className?: string }) {
  const paused = useMotionPaused();
  const [remainder, setRemainder] = useState<Remainder>(0);
  const [at, setAt] = useState(START_AT);
  const [taken, setTaken] = useState(false);
  const steps = useMemo(() => traceSteps(remainder), [remainder]);
  const last = steps.length - 1;
  const auto = !taken && !paused;
  const root = useRef<HTMLDivElement>(null);
  /** The last key pressed, or null when the program stands written. */
  const [typed, setTyped] = useState<number | null>(null);
  const [writing, setWriting] = useState(false);
  const blank = typed !== null && auto;

  // Blank the page while nobody is looking, then write once it is in view.
  useEffect(() => {
    const node = root.current;
    if (!node || paused || typeof IntersectionObserver === "undefined") return;
    // Measured now: an observer's first report can come after the visitor has
    // scrolled, and a window already on screen must not be emptied in front of them.
    if (node.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    const blankOut = window.setTimeout(() => {
      setAt(0);
      setTyped(0);
    }, 0);
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setWriting(true);
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => {
      window.clearTimeout(blankOut);
      observer.disconnect();
    };
  }, [paused]);

  useEffect(() => {
    if (!blank || !writing || typed === null) return;
    const timer = window.setTimeout(() => setTyped(typed + 1 < KEYS.length ? typed + 1 : null), KEYS[typed].wait);
    return () => window.clearTimeout(timer);
  }, [blank, writing, typed]);

  useEffect(() => {
    if (!auto || blank || at >= last) return;
    const timer = window.setTimeout(() => setAt((value) => Math.min(last, value + 1)), writing ? AFTER_WRITING_MS : AUTO_MS);
    return () => window.clearTimeout(timer);
  }, [auto, blank, writing, at, last]);

  const index = paused && !taken ? last : Math.min(at, last);
  // Nothing has run while the program is still being written.
  const step: TraceStep = blank ? { line: 0, value: "", rows: [], output: null } : steps[index];
  const atEnd = !blank && index === last;

  const go = (next: number) => {
    setTyped(null);
    setTaken(true);
    setAt(Math.max(0, Math.min(last, next)));
  };
  const flip = () => {
    setTaken(true);
    setRemainder((value) => (value === 0 ? 1 : 0));
    setAt(0);
  };

  const lines: React.ReactNode[] = [
    highlightPython("numbers = [3, 8, 5, 12]"),
    highlightPython("total = 0"),
    highlightPython("for n in numbers:"),
    <>
      {highlightPython("    if n % 2 == ")}
      <button
        type="button"
        onClick={flip}
        aria-label={`Change ${remainder} to ${remainder === 0 ? 1 : 0} on line 4`}
        data-testid="button-trace-flip"
        className="cm-number -my-1 inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded-sm border border-dashed border-highlight bg-code-focus px-1 align-baseline font-mono hover:border-solid"
      >
        {remainder}
      </button>
      {highlightPython(":")}
    </>,
    highlightPython("        total += n"),
    highlightPython("print(total)"),
  ];

  const page = blank ? KEYS[typed].text.split("\n") : null;
  const resting = blank && KEYS[typed].wait > 200;

  return (
    <div
      ref={root}
      role="group"
      aria-label="A program traced one line at a time"
      data-testid="home-trace"
      className={cn("overflow-hidden rounded-lg border border-border bg-popover text-foreground", className)}
    >
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <p className="flex min-h-11 items-center justify-between gap-3 border-b border-border px-4 text-xs">
            <span className="font-mono">evens.py</span>
            <span className="tabular-nums text-muted-foreground">
              {blank ? "typing" : `step ${index + 1} of ${steps.length}`}
            </span>
          </p>
          <div
            className="code-window cm-s-PyLabs overflow-x-auto bg-code-ground py-3 font-mono text-code leading-loose text-syn-fg sm:text-sm sm:leading-loose"
            aria-hidden={blank || undefined}
          >
            {lines.map((line, i) => {
              const here = step.line === i + 1;
              // Being written: every line keeps its room, and the caret stands after the last key.
              if (page) {
                return (
                  <div key={i} className="code-line whitespace-pre" data-unwritten={i >= page.length || undefined}>
                    {highlightPython(page[i] ?? "")}
                    {i === page.length - 1 ? <span className="caret" data-busy={!resting || undefined} /> : null}
                  </div>
                );
              }
              return (
                <div key={i} className="code-line whitespace-pre" data-mark={here ? "now" : undefined}>
                  {line}
                  {here ? <span className="trace-value ml-4 max-sm:hidden">{step.value}</span> : null}
                </div>
              );
            })}
          </div>
          {/* On a phone the remark goes under the code, where it fits. */}
          <p className="min-h-9 border-t border-border-subtle px-4 py-2 font-mono text-xs text-highlight-text sm:hidden">
            {blank ? "writing the program" : `line ${step.line}: ${step.value}`}
          </p>
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
            {blank ? (
              <Button size="sm" variant="outline" onClick={() => go(0)} data-testid="button-trace-step">
                <SkipForward aria-hidden="true" /> Skip typing
              </Button>
            ) : atEnd ? (
              <Button size="sm" onClick={() => go(0)} data-testid="button-trace-step">
                <RotateCcw aria-hidden="true" /> Start again
              </Button>
            ) : (
              <Button size="sm" onClick={() => go(index + 1)} data-testid="button-trace-step">
                <Pointer /> Step
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={index === 0} onClick={() => go(index - 1)} data-testid="button-trace-back">
              <Undo2 aria-hidden="true" /> Back
            </Button>
            <Button size="sm" variant="ghost" className="max-sm:hidden" disabled={atEnd} onClick={() => go(last)} data-testid="button-trace-end">
              <SkipForward aria-hidden="true" /> To the end
            </Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col border-t border-border lg:border-t-0 lg:border-l">
          <table className="w-full text-sm">
            <caption className="sr-only">Trace table: n, n % 2 and total after each turn of the loop</caption>
            <thead>
              <tr className="h-11 border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="pl-column font-mono font-medium">n</th>
                <th scope="col" className="font-mono font-medium">n % 2</th>
                <th scope="col" className="pr-4 font-mono font-medium">total</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {/* Four rows from the start, so the window never changes height. */}
              {NUMBERS.map((_, i) => {
                const row = step.rows[i];
                const here = row !== undefined && i === step.rows.length - 1 && step.line >= 3 && step.line <= 5;
                return (
                  <tr key={i} className={cn("h-9 border-b border-border-subtle", here && "bg-primary-subtle")}>
                    <td className="relative pl-column">
                      {here ? <Pointer className="absolute top-1/2 left-4 -translate-y-1/2 text-primary-text" /> : null}
                      {row?.n ?? <span className="text-muted-foreground">-</span>}
                    </td>
                    <td>{row?.rest ?? <span className="text-muted-foreground">-</span>}</td>
                    <td className="pr-4">{row?.total ?? <span className="text-muted-foreground">-</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex flex-1 flex-col justify-between gap-3 bg-muted px-4 py-3">
            <p className="font-mono text-code">
              <span className="text-muted-foreground" aria-hidden="true">
                {">>> "}
              </span>
              <span className="sr-only">Output: </span>
              {step.output ?? <span className="text-muted-foreground">nothing printed yet</span>}
            </p>
            <p className={cn("font-note text-sm text-highlight-text", blank && "invisible")}>Change the {remainder} on line 4, then step through it again.</p>
          </div>
        </div>
      </div>
      {/* Spoken only when the learner is driving; the automatic walk stays quiet. */}
      <p className="sr-only" role="status" aria-live="polite">
        {taken ? `Line ${step.line}: ${step.value}.${step.output ? ` Output ${step.output}.` : ""}` : ""}
      </p>
    </div>
  );
}
