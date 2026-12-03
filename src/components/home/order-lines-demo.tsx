"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, RotateCcw, X } from "lucide-react";
import { highlightPython } from "@/components/python-code";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

/** The program, in its working order. It prints 6. */
const SOLUTION = ["total = 0", "for n in range(1, 4):", "    total += n", "print(total)"] as const;
/** The order the sample starts in (fixed, so server and client agree). */
const START = [2, 3, 0, 1];

type Verdict = { right: boolean[]; solved: boolean } | null;

/**
 * A sample "order the lines" question on Home. Lines move with the arrow
 * buttons (keyboard and touch) and focus follows the moved line. Checked in
 * the browser because it is a sample; real quizzes are marked on the server
 * and keep their keys there until the attempt is finished.
 */
export function OrderLinesDemo() {
  const [order, setOrder] = useState<number[]>(START);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const list = useRef<HTMLOListElement>(null);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[from], next[to]] = [next[to], next[from]];
    setOrder(next);
    setVerdict(null);
    const direction = to < from ? "up" : "down";
    // Keep focus on the line that moved, on the same arrow where possible.
    requestAnimationFrame(() => {
      const row = list.current?.children[to];
      const target =
        row?.querySelector<HTMLButtonElement>(`[data-move="${direction}"]:not(:disabled)`) ??
        row?.querySelector<HTMLButtonElement>("[data-move]:not(:disabled)");
      target?.focus();
    });
  };

  const check = () => {
    const right = order.map((line, index) => line === index);
    setVerdict({ right, solved: right.every(Boolean) });
  };

  const wrong = verdict ? verdict.right.filter((ok) => !ok).length : 0;

  return (
    <div className="rounded-xl border border-border bg-popover p-4 shadow-card sm:p-5" data-testid="home-order-lines">
      <p className="font-mono text-xs text-muted-foreground">Sample question, order the lines</p>
      <p className="mt-1 text-md font-medium">Put the lines in order so the program prints 6.</p>
      <ol ref={list} className="cm-s-PyLabs mt-4 space-y-2" aria-label="Program lines">
        {order.map((line, index) => {
          const state = verdict ? (verdict.right[index] ? "right" : "wrong") : undefined;
          const text = SOLUTION[line];
          return (
            <li
              key={line}
              className={cn(
                "flex items-center gap-2 rounded-lg border bg-muted py-1 pl-3 pr-1 transition-colors duration-(--motion-quick) ease-crisp",
                state === "right" && "border-success-border bg-success-subtle",
                state === "wrong" && "border-danger-border bg-danger-subtle",
                !state && "border-border",
              )}
            >
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-code text-syn-fg">
                {highlightPython(text)}
              </code>
              {state ? (
                <span className={state === "right" ? "text-success-text" : "text-danger-text"}>
                  {state === "right" ? <Check size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                  <span className="sr-only">{state === "right" ? "in place" : "out of place"}</span>
                </span>
              ) : null}
              <Button
                variant="ghost"
                size="icon-sm"
                data-move="up"
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
                aria-label={`Move up: ${text.trim()}`}
              >
                <ArrowUp size={15} aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                data-move="down"
                disabled={index === order.length - 1}
                onClick={() => move(index, index + 1)}
                aria-label={`Move down: ${text.trim()}`}
              >
                <ArrowDown size={15} aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button size="sm" className="press min-h-11 rounded-full" onClick={check} data-testid="button-home-order-check">
          Check the order
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="press min-h-11 rounded-full"
          onClick={() => {
            setOrder(START);
            setVerdict(null);
          }}
        >
          <RotateCcw size={14} aria-hidden="true" /> Start again
        </Button>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
          {verdict
            ? verdict.solved
              ? "Right: it prints 6."
              : `Not yet: ${wrong} ${wrong === 1 ? "line is" : "lines are"} out of place.`
            : "Use the arrows to move a line."}
        </p>
      </div>
    </div>
  );
}
