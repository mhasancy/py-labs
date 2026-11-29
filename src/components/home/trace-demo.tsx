"use client";

import { useEffect, useMemo, useState } from "react";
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

/** Where the server HTML rests: partway through, with two rows written. */
const START_AT = 8;
/** Automatic steps after load: six at this pace stay inside five seconds. */
const AUTO_MS = 760;

/**
 * The hero of Home: a program traced one line at a time. The pointer moves to
 * the line that ran, the line says what it did, and the table fills in. Press
 * Step, go Back, or change the 0 on line 4 and trace it again. After load it
 * walks to the end once on its own; any press takes over, and reduced or
 * paused motion rests on the finished trace.
 */
export function TraceDemo({ className }: { className?: string }) {
  const paused = useMotionPaused();
  const [remainder, setRemainder] = useState<Remainder>(0);
  const [at, setAt] = useState(START_AT);
  const [taken, setTaken] = useState(false);
  const steps = useMemo(() => traceSteps(remainder), [remainder]);
  const last = steps.length - 1;
  const auto = !taken && !paused;

  useEffect(() => {
    if (!auto || at >= last) return;
    const timer = window.setTimeout(() => setAt((value) => Math.min(last, value + 1)), AUTO_MS);
    return () => window.clearTimeout(timer);
  }, [auto, at, last]);

  const index = paused && !taken ? last : Math.min(at, last);
  const step = steps[index];
  const atEnd = index === last;

  const go = (next: number) => {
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
        className="cm-number -my-1 inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded-sm border border-dashed border-highlight bg-highlight-subtle px-1 align-baseline font-mono hover:border-solid"
      >
        {remainder}
      </button>
      {highlightPython(":")}
    </>,
    highlightPython("        total += n"),
    highlightPython("print(total)"),
  ];

  return (
    <div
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
              step {index + 1} of {steps.length}
            </span>
          </p>
          <div className="code-window cm-s-PyLabs overflow-x-auto py-3 font-mono text-code leading-loose text-syn-fg sm:text-sm sm:leading-loose">
            {lines.map((line, i) => {
              const here = step.line === i + 1;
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
            line {step.line}: {step.value}
          </p>
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
            {atEnd ? (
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
                <th scope="col" className="pl-8 font-mono font-medium">n</th>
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
                    <td className="relative pl-8">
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
            <p className="font-note text-sm text-highlight-text">Change the {remainder} on line 4, then step through it again.</p>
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
