"use client";

/**
 * Step through (WI-20): runs a short program once under the tracer in the
 * disposable runner, then lets the learner move through its steps with Back,
 * Next, the slider or the arrow keys. Shows the line about to run, the
 * variables of the function running (changed ones marked) and the output so far.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button, Spinner } from "@/components/ui";
import { highlightPython } from "@/components/python-code";
import { runPython } from "@/lib/python";
import {
  STEP_MESSAGES,
  buildTraceProgram,
  parseTrace,
  stepSourceProblem,
  traceMarker,
  type StepTrace,
} from "@/lib/step-through";

type Recording =
  | { state: "running" }
  | { state: "ready"; trace: StepTrace }
  | { state: "failed"; message: string };

/** Runs the tracer and checks its result. Exported for tests. */
export async function recordSteps(source: string, signal?: AbortSignal): Promise<Recording> {
  const problem = stepSourceProblem(source);
  if (problem) return { state: "failed", message: STEP_MESSAGES[problem] };
  const marker = traceMarker();
  const result = await runPython(buildTraceProgram(source, marker), { signal, timeoutMs: 5000 });
  if (result.cancelled) return { state: "failed", message: "Step through was stopped." };
  const trace = parseTrace(result.output, marker);
  if (trace) return { state: "ready", trace };
  if (result.timedOut) return { state: "failed", message: "The program took longer than 5 seconds, so step through stopped it. Try a shorter program." };
  return { state: "failed", message: "Step through could not record this program. Run it normally to see what happened." };
}

export function StepThrough({
  source,
  onClose,
  onBusyChange,
}: {
  source: string;
  onClose: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [recording, setRecording] = useState<Recording>({ state: "running" });
  const [index, setIndex] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);
  const busyRef = useRef(onBusyChange);
  useEffect(() => { busyRef.current = onBusyChange; }, [onBusyChange]);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    let current = true;
    busyRef.current?.(true);
    recordSteps(source, controller.signal)
      .then((result) => { if (current) { setRecording(result); setIndex(0); } })
      .catch(() => { if (current) setRecording({ state: "failed", message: "Python could not start. Check the runner connection and try again." }); })
      .finally(() => { if (current) busyRef.current?.(false); });
    return () => {
      current = false;
      controller.abort();
      busyRef.current?.(false);
    };
  }, [source]);

  const lines = useMemo(() => source.replace(/\s+$/, "").split("\n"), [source]);
  const trace = recording.state === "ready" ? recording.trace : null;
  const steps = trace?.steps ?? [];
  const last = Math.max(0, steps.length - 1);
  const step = steps[Math.min(index, last)];
  const move = (to: number) => setIndex(Math.max(0, Math.min(last, to)));

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // The slider moves itself with the arrow keys; everywhere else in the view they step.
    if ((event.target as HTMLElement).tagName === "INPUT") return;
    if (event.key === "ArrowLeft") { event.preventDefault(); move(index - 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); move(index + 1); }
  };

  const ended = step?.line === null;
  const atEnd = index >= last;

  return (
    <section
      className="flex min-h-0 flex-1 flex-col overflow-y-auto"
      aria-label="Step through"
      onKeyDown={onKeyDown}
      data-testid="step-through"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-1.5">
        <p className="text-sm font-semibold text-foreground" role="status" aria-live="polite" aria-atomic="true" data-testid="text-step-position">
          {recording.state === "running"
            ? "Recording steps…"
            : step
              ? ended ? `Step ${index + 1} of ${steps.length}: program ended` : `Step ${index + 1} of ${steps.length}: line ${step.line}`
              : "Step through"}
        </p>
        <Button type="button" size="sm" variant="ghost" onClick={onClose} data-testid="button-close-step-through">
          <X aria-hidden="true" className="size-3.5" /> Close
        </Button>
      </div>

      {recording.state === "running" ? (
        <p className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
          <Spinner className="size-3.5" /> Running your program once to record each step.
        </p>
      ) : recording.state === "failed" ? (
        <p role="alert" className="px-4 py-3 text-sm text-danger-text" data-testid="text-step-error">{recording.message}</p>
      ) : step ? (
        <div className="space-y-3 px-3 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => move(index - 1)} disabled={index === 0} data-testid="button-step-back">
              <ChevronLeft aria-hidden="true" className="size-3.5" /> Back
            </Button>
            <Button type="button" size="sm" onClick={() => move(index + 1)} disabled={atEnd} data-testid="button-step-next">
              Next <ChevronRight aria-hidden="true" className="size-3.5" />
            </Button>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
              <span className="sr-only">Step</span>
              <input
                type="range"
                min={1}
                max={steps.length}
                value={index + 1}
                onChange={(event) => move(Number(event.target.value) - 1)}
                className="tap min-w-24 flex-1 accent-primary"
                aria-valuetext={ended ? "Program ended" : `Line ${step.line}`}
                data-testid="input-step-slider"
              />
            </label>
          </div>

          {/* cm-s-PyLabs colours the tokens like the editor, so the code reads the same as where it was written (WP-22). */}
          <ol className="cm-s-PyLabs overflow-x-auto rounded-md border border-border bg-code-ground py-1 font-mono text-sm" aria-label="Your code">
            {lines.map((text, at) => {
              const current = step.line === at + 1;
              return (
                <li
                  key={at}
                  aria-current={current ? "step" : undefined}
                  className={`flex gap-3 border-l-2 px-2 whitespace-pre ${current ? "border-primary bg-primary-subtle text-syn-fg" : "border-transparent text-syn-fg"}`}
                  data-testid={current ? "step-current-line" : undefined}
                >
                  <span className={`w-6 shrink-0 text-right tabular-nums ${current ? "font-semibold text-primary-text" : "text-muted-foreground"}`} aria-hidden="true">{at + 1}</span>
                  <span>{text ? highlightPython(text) : " "}</span>
                </li>
              );
            })}
          </ol>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-sm" data-testid="table-step-variables">
              <caption className="bg-muted px-3 py-2 text-left font-medium text-muted-foreground">
                {ended ? "Variables when the program ended" : step.scope ? `Variables in ${step.scope}()` : "Variables in the main program"}
              </caption>
              <thead className="sr-only">
                <tr><th scope="col">Name</th><th scope="col">Value</th></tr>
              </thead>
              <tbody>
                {step.vars.length ? step.vars.map(([name, value]) => {
                  const changed = step.changed.includes(name);
                  return (
                    <tr key={name} className="border-t border-border-subtle" data-testid={`row-step-var-${name}`}>
                      <th scope="row" className="px-3 py-1.5 text-left font-mono font-medium text-foreground">{name}</th>
                      <td className={`px-3 py-1.5 font-mono ${changed ? "font-semibold text-primary-text" : "text-foreground"}`}>
                        {value}
                        {changed ? <span className="sr-only"> (changed)</span> : null}
                      </td>
                    </tr>
                  );
                }) : (
                  <tr className="border-t border-border-subtle">
                    <td colSpan={2} className="px-3 py-1.5 text-muted-foreground">No variables yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div>
            <p className="text-sm font-medium text-muted-foreground">Output so far</p>
            <pre className="m-0 font-mono text-sm whitespace-pre-wrap text-foreground" data-testid="text-step-output">
              {trace!.output.slice(0, step.outputLength) || "(nothing printed yet)"}
            </pre>
          </div>

          {atEnd && (trace!.stopped || trace!.error) ? (
            <p role="note" className={`text-sm ${trace!.error ? "text-danger-text" : "text-warning-text"}`} data-testid="text-step-stopped">
              {trace!.error
                ? `The program stopped with ${trace!.error.type}${trace!.error.line ? ` on line ${trace!.error.line}` : ""}: ${trace!.error.message}`
                : STEP_MESSAGES[trace!.stopped!]}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="px-4 py-3 text-sm text-muted-foreground">Nothing to step through.</p>
      )}
    </section>
  );
}
