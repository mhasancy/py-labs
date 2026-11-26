"use client";

import { Check, X } from "lucide-react";
import { CheckDraw } from "@/components/motion";
import { highlightPython } from "@/components/python-code";
import { CodeWindow, type CodeLine } from "@/components/run-it";
import { cn } from "@/lib/utils";

/**
 * The Home page's Fix it task, told in five steps. A picture of the Lab, not
 * the Lab: nothing runs here, and the real Lab lives at /lab. The server and
 * paused motion always show the last step (fixed, run, passing).
 *
 *   0 the program as given: it prints 15 and one test fails
 *   1 the wrong line is marked
 *   2 its 1 rolls to 0
 *   3 Run prints 30
 *   4 the tests pass and practice is saved
 */
export type FixItStep = 0 | 1 | 2 | 3 | 4;
export const FIX_IT_DONE: FixItStep = 4;

const TESTS = [
  { label: "Prints 30", passesFrom: 3 },
  { label: "Skips the odd numbers", passesFrom: 3 },
  { label: "Keeps the for loop", passesFrom: 0 },
] as const;

export function FixItDemo({ step, className }: { step: FixItStep; className?: string }) {
  const fixed = step >= 2;
  const ran = step >= 3;
  const lines: CodeLine[] = [
    "# add up the even numbers",
    "numbers = (3, 8, 5, 12, 7, 10)",
    "total = 0",
    "for n in numbers:",
    {
      mark: step === 1 ? "bug" : step === 2 ? "focus" : undefined,
      node: (
        <>
          {highlightPython("    if n % 2 == ")}
          <span className="cm-number">
            <span className="digit-roll" data-rolled={fixed ? "true" : "false"} aria-hidden="true">
              <span>1</span>
              <span>0</span>
            </span>
            <span className="sr-only">{fixed ? "0" : "1"}</span>
          </span>
          {highlightPython(":")}
        </>
      ),
    },
    "        total += n",
    "print(total)",
  ];

  const status =
    step === 4 ? (
      <span className="inline-flex items-center gap-1.5 font-medium text-success-text">
        <Check size={13} aria-hidden="true" /> Practice saved
      </span>
    ) : step === 3 ? (
      <span className="text-muted-foreground">Ran</span>
    ) : fixed ? (
      <span className="text-muted-foreground">Edited, not run</span>
    ) : (
      <span className="font-medium text-danger-text">1 test failing</span>
    );

  return (
    <CodeWindow
      className={className}
      file="for loop Lab · Fix it · fix_it.py"
      label="Fix it task: add up the even numbers"
      status={status}
      lines={lines}
      output={
        <span>
          <span className="text-muted-foreground" aria-hidden="true">
            {"> "}
          </span>
          <span className="sr-only">Output: </span>
          {ran ? "30" : "15"}
        </span>
      }
      footer={
        <ul className="grid gap-1.5 text-sm sm:grid-cols-3" aria-label="Tests">
          {TESTS.map((test) => {
            const pass = step >= test.passesFrom;
            return (
              <li key={test.label} className="flex items-center gap-2">
                <span
                  className={cn(
                    "relative flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-(--motion-quick) ease-crisp",
                    pass ? "border-success-border bg-success-subtle text-success-text" : "border-danger-border bg-danger-subtle text-danger-text",
                  )}
                >
                  {/* Always mounted, so turning true draws the tick. */}
                  <CheckDraw checked={pass} className="size-3.5" />
                  {pass ? null : <X size={12} aria-hidden="true" className="absolute" />}
                </span>
                <span className="text-foreground">{test.label}</span>
                <span className="sr-only">{pass ? ", passed" : ", failed"}</span>
              </li>
            );
          })}
        </ul>
      }
    />
  );
}
