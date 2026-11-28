"use client";

/**
 * Small interactive pieces the shared lesson renderer drops into its reading
 * sections. They hold no learner record and earn nothing: a prediction is
 * checked against the output the lesson already prints in public, and the
 * takeaway ticks stay in this browser only (localStorage, best effort).
 */
import { useEffect, useId, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Circle,
  Eye,
  Lightbulb,
  RotateCcw,
  StepForward,
  Target,
  XCircle,
} from "lucide-react";
import { Button, Progress, buttonClass } from "@/components/ui";
import { highlightPython } from "@/components/python-code";
import type { CodeAnatomyPart, CodeTourStep } from "@/content";
import { BlockLabel } from "./section";
import { useMarkWhen } from "./activities/progress";
import { Stepper } from "./deck";
import { inlineCode } from "./text";

/** Output lines as the terminal shows them: no trailing spaces or trailing blank lines. */
export function outputLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n").map((line) => line.replace(/\s+$/, ""));
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

export type LineVerdict = { expected: string; guess: string; ok: boolean };

/** Compares a typed prediction with the real output, line by line. */
export function comparePrediction(guess: string, expected: string): LineVerdict[] {
  const want = outputLines(expected);
  const got = outputLines(guess);
  return want.map((line, index) => {
    const typed = got[index] ?? "";
    return { expected: line, guess: typed, ok: typed === line };
  });
}

/**
 * "Predict first": the learner types what a worked example prints, then
 * checks it line by line. `children` is the example's explanation, opened once
 * the prediction is checked (or by hand, so nothing is ever locked away).
 */
export function PredictOutput({ expected, children }: { expected: string; children?: ReactNode }) {
  const inputId = useId();
  const [guess, setGuess] = useState("");
  const [verdict, setVerdict] = useState<LineVerdict[] | null>(null);
  const [explained, setExplained] = useState(false);
  const rows = Math.min(8, Math.max(2, outputLines(expected).length));
  const right = verdict?.filter((line) => line.ok).length ?? 0;
  const allRight = verdict !== null && right === verdict.length;

  const check = () => {
    setVerdict(comparePrediction(guess, expected));
    setExplained(true);
  };
  const reveal = () => {
    setVerdict(comparePrediction("", expected));
    setExplained(true);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-xl border border-highlight-border bg-highlight-subtle p-4">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-highlight-text" aria-hidden="true" />
          <BlockLabel tone="highlight">Predict first</BlockLabel>
        </div>
        <label htmlFor={inputId} className="block text-sm leading-relaxed text-foreground">
          Read the code. What will it print? Type it line by line, then check.
        </label>
        <textarea
          id={inputId}
          value={guess}
          rows={rows}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(event) => {
            setGuess(event.target.value);
            if (verdict) setVerdict(null);
          }}
          className="w-full resize-y rounded-md border border-border bg-popover p-3 font-mono text-code leading-relaxed text-syn-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border"
          placeholder="Your prediction"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={check} disabled={!guess.trim()} data-testid="button-check-prediction">
            <Target className="h-3.5 w-3.5" aria-hidden="true" /> Check my prediction
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={reveal} data-testid="button-show-output">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Just show the output
          </Button>
        </div>
        <div role="status" aria-live="polite">
          {verdict ? (
            <div className="pop-in space-y-2">
              {guess.trim() ? (
                <p className={`text-sm font-bold ${allRight ? "text-success-text" : "text-warning-text"}`} data-testid="text-prediction-verdict">
                  {allRight
                    ? `Spot on: all ${verdict.length} ${verdict.length === 1 ? "line" : "lines"} right.`
                    : `${right} of ${verdict.length} ${verdict.length === 1 ? "line" : "lines"} right. Compare, then run it to see for yourself.`}
                </p>
              ) : null}
              <ol aria-label="Expected output, line by line" className="overflow-x-auto rounded-md border border-border bg-popover p-3 font-mono text-code leading-relaxed">
                {verdict.map((line, index) => (
                  <li key={index} className="flex items-start gap-2 whitespace-pre">
                    {guess.trim() ? (
                      line.ok ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-text" aria-label="Matches" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger-text" aria-label="Differs" />
                      )
                    ) : null}
                    <span className="text-syn-fg">{line.expected || " "}</span>
                    {guess.trim() && !line.ok ? (
                      <span className="text-muted-foreground">
                        {line.guess ? `(you wrote ${line.guess})` : "(missing)"}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      </div>
      {children ? (
        <details
          open={explained}
          onToggle={(event) => setExplained((event.currentTarget as HTMLDetailsElement).open)}
          className="group space-y-2"
        >
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md text-xs font-bold uppercase tracking-wider text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border [&::-webkit-details-marker]:hidden">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
            How it works
            <span className="font-medium normal-case tracking-normal group-open:hidden">(open after your guess)</span>
          </summary>
          <div className="slide-up pt-2">{children}</div>
        </details>
      ) : null}
    </div>
  );
}

/** Syntax colour of an anatomy part, by the kind its author gave it. */
const KIND_CLASS: Record<string, string> = {
  builtin: "text-syn-builtin",
  keyword: "text-syn-keyword",
  string: "text-syn-string",
  number: "text-syn-number",
  operator: "text-syn-operator",
  punctuation: "text-syn-operator",
  name: "text-syn-def",
  comment: "text-syn-comment",
};

/**
 * One line of code taken apart: each labelled token is a button, and the
 * panel below explains the selected one. The stepper walks them in order.
 */
export function CodeAnatomyInspector({
  anatomy,
  activityId,
}: {
  anatomy: { code: string; output?: string; parts: CodeAnatomyPart[] };
  activityId?: string;
}) {
  const labelled = anatomy.parts.flatMap((part, index) => (part.label ? [index] : []));
  const [selected, setSelected] = useState(labelled[0] ?? 0);
  const [seen, setSeen] = useState<Set<number>>(() => new Set([labelled[0] ?? 0]));
  const part = anatomy.parts[selected];
  const position = labelled.indexOf(selected);
  useMarkWhen(activityId, seen.size === labelled.length);
  const choose = (index: number) => {
    setSelected(index);
    setSeen((previous) => new Set(previous).add(index));
  };
  // One column per labelled part. Unlabelled punctuation joins the column before it (or the
  // first one), so no column has an empty label and the eye reads label to label.
  const columns: { index: number; pieces: { text: string; kind?: string; main: boolean }[] }[] = [];
  let leading: { text: string; kind?: string; main: boolean }[] = [];
  anatomy.parts.forEach((piece, index) => {
    // Punctuation keeps its spaces in the joined code, but the column already separates it.
    const text = piece.kind === "punctuation" || piece.kind === "operator" ? piece.text.trim() || piece.text : piece.text;
    if (piece.label) {
      columns.push({ index, pieces: [...leading, { text, kind: piece.kind, main: true }] });
      leading = [];
    } else if (columns.length) columns[columns.length - 1].pieces.push({ text, kind: piece.kind, main: false });
    else leading.push({ text, kind: piece.kind, main: false });
  });

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <Stepper
        index={Math.max(0, position)}
        count={labelled.length}
        noun="Part"
        pill
        onChange={(at) => choose(labelled[at])}
        aside={
          <>
            <span className="flex items-center gap-2 text-sm text-foreground">
              <Target className="h-4 w-4 shrink-0 text-highlight-text" aria-hidden="true" />
              <span>
                <strong>Tap</strong> any part of the code below, or press <strong>Next</strong>.
              </span>
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                seen.size === labelled.length ? "border-success-border bg-card text-success-text" : "border-highlight-border bg-card text-highlight-text"
              }`}
              aria-live="polite"
            >
              {seen.size === labelled.length ? "All parts explored!" : `${seen.size} of ${labelled.length} explored`}
            </span>
          </>
        }
      />
      {/* A two-row table of the line: code on top, each part's job under it, one column per labelled part. Wide lines scroll sideways. */}
      <div className="overflow-x-auto">
        <div
          className="mx-auto flex w-max divide-x divide-border-subtle overflow-hidden rounded-xl border border-border bg-popover font-code"
          aria-label={`Code: ${anatomy.code}`}
          role="group"
        >
          {columns.map(({ index, pieces }) => {
            const piece = anatomy.parts[index];
            const active = selected === index;
            return (
              <button
                key={index}
                type="button"
                aria-pressed={active}
                aria-label={`${pieces.map(bit => bit.text).join("").trim()} ${piece.label}`}
                onClick={() => choose(index)}
                className={`press group flex flex-col transition-colors duration-(--motion-quick) ease-crisp focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-border ${
                  active ? "bg-primary-subtle" : "hover:bg-muted"
                }`}
              >
                <span className="flex flex-1 items-center justify-center whitespace-pre px-3 py-3 text-lg leading-tight sm:px-4 sm:text-2xl" aria-hidden="true">
                  {pieces.map((bit, at) => (
                    <span key={at} className={bit.main ? `font-semibold ${KIND_CLASS[bit.kind ?? ""] ?? "text-syn-fg"}` : "font-normal text-syn-comment"}>
                      {bit.text}
                    </span>
                  ))}
                </span>
                <span
                  className={`flex items-center justify-center gap-1 whitespace-nowrap border-t px-3 py-2 font-sans text-xs sm:px-4 sm:text-sm ${
                    active ? "border-primary-border font-semibold text-primary-text" : "border-border-subtle bg-card font-medium text-muted-foreground group-hover:text-foreground"
                  }`}
                  aria-hidden="true"
                >
                  {seen.has(index) && !active ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success-text" aria-hidden="true" /> : null}
                  {piece.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div role="status" aria-live="polite">
        {part?.label ? (
          <p key={selected} className="pop-in rounded-xl border border-primary-border bg-primary-subtle p-4 text-sm leading-relaxed text-foreground [&_code]:font-code [&_code]:text-sm">
            <span className="mr-2 font-bold text-primary-text">{part.label}:</span>
            {inlineCode(part.note ?? "")}
          </p>
        ) : null}
      </div>
      {anatomy.output !== undefined ? (
        <p className="text-sm text-muted-foreground">
          Prints <code className="rounded-md border border-border bg-popover px-1.5 py-0.5 font-code text-sm font-medium text-syn-fg">{anatomy.output}</code>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Steps through a short program the way the interpreter does: one line at a
 * time, with the names it holds and the output so far. Authored, not traced
 * live; `pnpm validate:lessons` checks the outputs against CPython.
 */
export function CodeTourStepper({ tour, activityId }: { tour: { code: string; steps: CodeTourStep[] }; activityId?: string }) {
  const lines = tour.code.split("\n");
  const [step, setStep] = useState(-1);
  const current = step >= 0 ? tour.steps[step] : null;
  const finished = step === tour.steps.length - 1;
  useMarkWhen(activityId, finished);
  const ran = new Set(tour.steps.slice(0, step).map((entry) => entry.line));
  const output = tour.steps
    .slice(0, step + 1)
    .flatMap((entry) => (entry.output ? [entry.output] : []))
    .join("\n");
  const vars = Object.entries(current?.vars ?? {});

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-foreground" aria-live="polite">
          {step < 0 ? (
            "Ready. Press Step to run the first line."
          ) : (
            <>
              <span className="rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-xs text-primary-text">
                Step {step + 1} of {tour.steps.length}
              </span>
              <span className="ml-2">line {current?.line}</span>
            </>
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => setStep(-1)} disabled={step < 0}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restart
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setStep((at) => Math.max(-1, at - 1))} disabled={step < 0}>
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setStep((at) => Math.min(tour.steps.length - 1, at + 1))}
            disabled={finished}
            data-testid="button-tour-step"
          >
            <StepForward className="h-3.5 w-3.5" aria-hidden="true" /> Step
          </Button>
        </div>
      </div>
      <Progress value={((step + 1) / tour.steps.length) * 100} label="Code tour progress" />
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left: the program with its output under it, like an editor and console. Right: what Python does and the names it holds. Both columns stretch to one height. */}
        <div className="flex flex-col gap-3">
        <ol aria-label="Program" className="cm-s-PyLabs flex-1 overflow-x-auto rounded-xl border border-border bg-muted py-3 font-mono text-code leading-relaxed">
          {lines.map((text, index) => {
            const number = index + 1;
            const active = current?.line === number;
            return (
              <li
                key={index}
                aria-current={active ? "step" : undefined}
                className={`flex gap-3 border-l-4 px-3 py-0.5 whitespace-pre transition-colors duration-(--motion-quick) ease-crisp ${
                  active ? "border-primary bg-primary-subtle" : "border-transparent"
                }`}
              >
                <span aria-hidden="true" className="w-5 shrink-0 text-right text-muted-foreground">
                  {active ? <ChevronRight className="inline h-3.5 w-3.5 text-primary-text" /> : number}
                </span>
                <span className={`text-syn-fg ${active || ran.has(number) || step < 0 ? "" : "opacity-60"}`}>{text ? highlightPython(text) : " "}</span>
              </li>
            );
          })}
        </ol>
          <div className="rounded-xl border border-border bg-popover p-4">
            <BlockLabel>Output so far</BlockLabel>
            {output ? (
              <pre role="region" aria-label="Output so far" tabIndex={0} className="mt-1.5 min-h-6 overflow-x-auto whitespace-pre font-mono text-code leading-relaxed text-syn-fg">
                {output}
              </pre>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">Nothing printed yet.</p>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {/* flex-1 on both boxes (with basis 0), so they split the column height half and half. */}
          <div role="status" aria-live="polite" className="min-h-20 flex-1 basis-0 rounded-xl border border-highlight-border bg-highlight-subtle p-4">
            <BlockLabel tone="highlight">What Python does</BlockLabel>
            <p key={step} className="pop-in mt-1.5 text-sm leading-relaxed text-foreground">
              {current ? inlineCode(current.note) : "Python reads the program from the top. Nothing has run yet."}
            </p>
          </div>
          <div className="flex-1 basis-0 rounded-xl border border-border bg-muted p-4">
            <BlockLabel>Names</BlockLabel>
            {vars.length ? (
              <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-code">
                {vars.map(([name, value]) => (
                  <div key={name} className="contents">
                    <dt className="text-syn-def">{name}</dt>
                    <dd className="text-syn-number">{value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">None yet.</p>
            )}
          </div>
        </div>
      </div>
      {finished ? (
        <p className="pop-in text-sm font-bold text-success-text">
          Program finished. Every line ran once, top to bottom.
        </p>
      ) : null}
    </div>
  );
}

const storageKey = (lessonId: string) => `pylabs.takeaways.${lessonId}`;

function readTicks(lessonId: string, count: number): boolean[] {
  const empty = Array.from({ length: count }, () => false);
  try {
    const raw = window.localStorage.getItem(storageKey(lessonId));
    const saved: unknown = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(saved)) return empty;
    return empty.map((_, index) => saved.includes(index));
  } catch {
    return empty;
  }
}

function writeTicks(lessonId: string, ticks: boolean[]) {
  try {
    const indexes = ticks.flatMap((ticked, index) => (ticked ? [index] : []));
    window.localStorage.setItem(storageKey(lessonId), JSON.stringify(indexes));
  } catch {
    /* storage unavailable: the ticks last for this visit only */
  }
}

/**
 * Key takeaways as an "I can..." list the learner ticks off. Ticks are kept in
 * this browser and never sent anywhere; once every point is ticked the list
 * points at the lesson quiz.
 */
export function TakeawayChecklist({ lessonId, points }: { lessonId: string; points: string[] }) {
  const [ticks, setTicks] = useState<boolean[]>(() => points.map(() => false));
  // Read after mount so the server HTML and the first client render agree.
  useEffect(() => {
    setTicks(readTicks(lessonId, points.length));
  }, [lessonId, points.length]);

  const done = ticks.filter(Boolean).length;
  const allDone = points.length > 0 && done === points.length;
  const toggle = (index: number) => {
    setTicks((previous) => {
      const next = previous.map((ticked, at) => (at === index ? !ticked : ticked));
      writeTicks(lessonId, next);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Tick each one you could explain to a friend.</p>
        <p className="text-sm font-semibold text-foreground" aria-live="polite">
          {done} of {points.length}
        </p>
      </div>
      <Progress value={(done / Math.max(1, points.length)) * 100} label="Takeaways ticked" />
      <ul className="grid gap-3 md:grid-cols-2">
        {points.map((point, index) => {
          const ticked = ticks[index] ?? false;
          return (
            <li key={index}>
              <button
                type="button"
                aria-pressed={ticked}
                onClick={() => toggle(index)}
                className={`press flex h-full w-full items-start gap-3 rounded-xl border p-4 text-left text-sm leading-relaxed text-foreground transition-colors duration-(--motion-quick) ease-crisp focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border ${
                  ticked ? "border-success-border bg-success-subtle" : "border-primary-border bg-primary-subtle hover:bg-muted"
                }`}
              >
                {ticked ? (
                  <CheckCircle2 className="pop-in mt-0.5 h-4 w-4 shrink-0 text-success-text" aria-hidden="true" />
                ) : (
                  <Circle className="mt-0.5 h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                )}
                <span>{inlineCode(point)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div role="status" aria-live="polite">
        {allDone ? (
          <div className="pop-in flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success-border bg-success-subtle p-4">
            <p className="text-sm font-bold text-success-text">All ticked. You are ready for the lesson quiz.</p>
            <a href={`/quiz/${lessonId}`} className={buttonClass({ size: "sm" })}>
              Take the quiz
            </a>
          </div>
        ) : null}
      </div>
    </div>
  );
}
