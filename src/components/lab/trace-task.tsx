"use client";

/**
 * "Trace it" Lab task: a read-only program and a table of variable values to
 * fill in, one row per change. The expected table never reaches the browser:
 * `checkLabTrace` compares it on the server and returns only the coordinates
 * of wrong cells. Hints and the answer are revealed through the same recorded
 * reveal actions as every other exercise. Practice only, no XP. A visitor
 * without an account can fill in and check the table (`checkLabTraceAsGuest`,
 * nothing stored); hints and the answer stay behind sign-in.
 */
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, CircleAlert, CircleCheck, Eye, Lightbulb, Table2 } from "lucide-react";
import { checkLabTrace, checkLabTraceAsGuest, revealExerciseHint, revealExerciseSolution } from "@/app/actions/learn";
import { emitBadgeEarned } from "@/components/xp-toast";
import { CodeCard } from "@/components/code";
import { ConfirmModal } from "@/components/confirm-modal";
import { Badge, Button } from "@/components/ui";
import type { ClientLabTask } from "@/lib/exercise-projection";
import { TRACE_LIMITS } from "@/lib/lab-tasks";

type TraceTaskProps = {
  task: ClientLabTask & { trace: NonNullable<ClientLabTask["trace"]> };
  passed: boolean;
  initialStatus?: string;
  signedIn: boolean;
  badge?: ReactNode;
  onPassed: () => void;
};

const emptyTable = (rows: number, columns: number) => Array.from({ length: rows }, () => Array.from({ length: columns }, () => ""));
const cellKey = (row: number, column: number) => `${row}:${column}`;

export function TraceTask({ task, passed, initialStatus, signedIn, badge, onPassed }: TraceTaskProps) {
  const { columns, rowCount } = task.trace;
  const captionId = useId();
  // A visitor who signs in comes back to this Lab page.
  const back = encodeURIComponent(usePathname());
  const [cells, setCells] = useState(() => emptyTable(rowCount, columns.length));
  const [wrong, setWrong] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hints, setHints] = useState<string[]>([]);
  const [answer, setAnswer] = useState<string[][] | null>(null);
  const [answerViewed, setAnswerViewed] = useState(initialStatus === "solution_revealed");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const checkSequence = useRef(0);
  const solved = passed || (result?.ok && !answerViewed);

  const setCell = (row: number, column: number, value: string) => {
    setCells((current) => current.map((line, r) => (r === row ? line.map((cell, c) => (c === column ? value : cell)) : line)));
    setWrong((current) => {
      if (!current.has(cellKey(row, column))) return current;
      const next = new Set(current);
      next.delete(cellKey(row, column));
      return next;
    });
  };

  const check = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const sequence = ++checkSequence.current;
    setBusy(true);
    try {
      const response = signedIn
        ? await checkLabTrace({ taskId: task.progressId, cells })
        : await checkLabTraceAsGuest({ taskId: task.progressId, cells });
      if (sequence !== checkSequence.current) return;
      if (!response.ok) {
        setResult({ ok: false, message: response.message ?? "The table could not be checked. Please retry." });
        return;
      }
      setWrong(new Set(response.data.wrong.map(([row, column]) => cellKey(row, column))));
      const earned = "newAchievements" in response.data ? (response.data as { newAchievements: string[] }).newAchievements : undefined;
      if (earned) emitBadgeEarned(earned);
      const count = response.data.wrong.length;
      setResult(
        response.data.passed
          ? { ok: true, message: !signedIn ? "Every value is right. This browser remembers it. Sign in to save the tasks you pass to your account." : answerViewed ? "Every value is right. The answer was viewed first, so this is saved as practice, not completion." : "Every value is right. Practice complete." }
          : { ok: false, message: `${count} ${count === 1 ? "cell is" : "cells are"} not right yet. They are marked in the table.` },
      );
      if (response.data.passed && !answerViewed) onPassed();
    } catch {
      if (sequence === checkSequence.current) setResult({ ok: false, message: "The table could not be checked. Check your connection and try again." });
    } finally {
      if (sequence === checkSequence.current) setBusy(false);
    }
  };

  const nextHint = async () => {
    setRevealError(null);
    const response = await revealExerciseHint(task.progressId, hints.length).catch(() => null);
    if (!response?.ok) {
      setRevealError(response?.message ?? "The hint could not be loaded. Check your connection and try again.");
      return;
    }
    setHints((current) => [...current, response.data.hint]);
  };

  const showAnswer = async () => {
    setConfirmOpen(false);
    setRevealError(null);
    const response = await revealExerciseSolution(task.progressId).catch(() => null);
    if (!response?.ok || !response.data.rows) {
      setRevealError(response?.ok === false ? response.message : "The answer could not be loaded. Check your connection and try again.");
      return;
    }
    setAnswer(response.data.rows);
    setAnswerViewed(true);
  };

  return (
    <section className="my-4 rounded-lg border border-border p-panel" id={`exercise-${task.progressId.replace(/[^a-z0-9_-]/gi, "-")}`} data-exercise-id={task.progressId}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="m-0 text-subtitle">{task.title}</h2>
        {badge}
        {solved ? (
          <Badge tone="good" className="gap-1">
            <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> Practice complete
          </Badge>
        ) : answerViewed ? (
          <Badge tone="warn">Answer viewed</Badge>
        ) : (
          <Badge tone="neutral">Not passed yet</Badge>
        )}
      </div>
      <div className="prose-lesson text-base" dangerouslySetInnerHTML={{ __html: task.prompt }} />
      <CodeCard code={task.starter} caption="The program to trace" runnable={false} />

        <form onSubmit={check} className="space-y-3">
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-sm" aria-describedby={captionId}>
              <caption id={captionId} className="sr-only">
                Trace table: one row each time {columns.join(" or ")} changes. Type each value as Python would show it.
              </caption>
              <thead className="bg-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">Step</th>
                  {columns.map((column) => (
                    <th key={column} scope="col" className="px-3 py-2 text-left font-mono font-medium text-foreground">{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cells.map((row, r) => (
                  <tr key={r} className="border-t border-border-subtle">
                    <th scope="row" className="px-3 py-1.5 text-left font-normal tabular-nums text-muted-foreground">{r + 1}</th>
                    {row.map((value, c) => {
                      const isWrong = wrong.has(cellKey(r, c));
                      return (
                        <td key={c} className="px-2 py-1.5">
                          <input
                            value={value}
                            onChange={(event) => setCell(r, c, event.target.value)}
                            maxLength={TRACE_LIMITS.cell}
                            spellCheck={false}
                            autoComplete="off"
                            aria-label={`Step ${r + 1}, ${columns[c]}`}
                            aria-invalid={isWrong || undefined}
                            className={`h-10 w-full min-w-16 rounded-sm border px-2 font-mono text-base text-foreground sm:text-code ${isWrong ? "border-danger-border bg-danger-subtle" : "border-input bg-popover"}`}
                            data-testid={`trace-cell-${r}-${c}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy} className="w-36 shrink-0" data-testid="button-check-trace">
              <Table2 className="h-4 w-4" aria-hidden="true" /> {busy ? "Checking" : "Check table"}
            </Button>
            {signedIn ? (
            <Button type="button" variant="outline" onClick={() => void nextHint()} disabled={hints.length >= task.hintCount}>
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              {hints.length === 0 ? "Show a hint" : hints.length >= task.hintCount ? "No hints left" : `Next hint (${hints.length}/${task.hintCount})`}
            </Button>
            ) : (
              <p className="m-0 self-center text-sm text-muted-foreground" data-testid="trace-guest-help">
                <Link href={`/signin?next=${back}`} className="text-link">Sign in</Link> for hints and the answer.
              </p>
            )}
            {signedIn && (hints.length >= task.hintCount || result) ? (
              <Button type="button" variant="ghost" onClick={() => (answerViewed && answer ? setAnswer(null) : answerViewed ? void showAnswer() : setConfirmOpen(true))}>
                <Eye className="h-4 w-4" aria-hidden="true" /> {answer ? "Hide the answer" : "Show the answer"}
              </Button>
            ) : null}
          </div>
        </form>

      {revealError ? <p className="mt-2 text-xs font-medium text-danger-text" role="alert">{revealError}</p> : null}
      {hints.length > 0 ? (
        <ol className="mt-3 space-y-2 text-sm">
          {hints.map((hint, index) => (
            <li key={index} className="rounded-md border border-border bg-muted px-3 py-2 text-muted-foreground">
              <span className="mr-1 font-semibold text-foreground">Hint {index + 1}:</span>
              {hint}
            </li>
          ))}
        </ol>
      ) : null}
      <div role="status" aria-live="polite" aria-atomic="true" data-testid="text-trace-verdict">
        {result ? (
          <p className={`mt-3 mb-0 flex items-center gap-2 rounded-md border px-3 py-2 text-sm ${result.ok ? "border-primary-border bg-primary-subtle" : "border-danger-border bg-danger-subtle"}`}>
            {result.ok ? <CircleCheck className="h-4 w-4 text-primary-text" aria-hidden="true" /> : <CircleAlert className="h-4 w-4 text-danger-text" aria-hidden="true" />}
            {result.message}
          </p>
        ) : null}
      </div>
      {answer ? (
        <div className="mt-4 overflow-x-auto rounded-md border border-border">
          <table className="w-full border-collapse text-sm">
            <caption className="px-3 py-2 text-left text-sm font-semibold text-muted-foreground">The answer</caption>
            <thead className="bg-muted">
              <tr>
                <th scope="col" className="px-3 py-2 text-left font-medium text-muted-foreground">Step</th>
                {columns.map((column) => <th key={column} scope="col" className="px-3 py-2 text-left font-mono font-medium">{column}</th>)}
              </tr>
            </thead>
            <tbody>
              {answer.map((row, r) => (
                <tr key={r} className="border-t border-border-subtle">
                  <th scope="row" className="px-3 py-1.5 text-left font-normal tabular-nums text-muted-foreground">{r + 1}</th>
                  {row.map((cell, c) => <td key={c} className="px-3 py-1.5 font-mono text-code">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <ConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Show the answer?"
        description="Try a hint first if you want to trace it yourself. After viewing the answer, a right table is saved as practice, not completion."
        confirmText="Show the answer"
        cancelText="Keep trying"
        tone="warn"
        icon={AlertTriangle}
        onConfirm={() => void showAnswer()}
      />
    </section>
  );
}
