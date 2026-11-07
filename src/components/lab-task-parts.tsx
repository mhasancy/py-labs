"use client";

/**
 * Kind-specific pieces of a lesson Lab task: the kind badge, the typed
 * prediction box and the trace table. The editor itself is ExerciseCard.
 */
import { useId, useState } from "react";
import { CircleCheck } from "lucide-react";
import { checkLabTrace } from "@/app/actions/learn";
import { Badge, Button } from "@/components/ui";
import type { LabTaskKind } from "@/content";
import { LAB_KIND_INFO } from "@/lib/lab-kinds";
import { markLearningDirty } from "@/lib/learning-refresh";

export function KindBadge({ kind }: { kind: LabTaskKind }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <Badge tone="primary" data-testid={`lab-kind-${kind}`}>{LAB_KIND_INFO[kind].label}</Badge>
      <span>{LAB_KIND_INFO[kind].hint}</span>
    </p>
  );
}

/** Predict-then-run: the learner commits to an answer before running. */
export function PredictInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">Your prediction: what will it print?</label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={3}
        spellCheck={false}
        className="w-full rounded-lg border border-border bg-popover p-3 font-mono text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary-border"
        placeholder="Type the exact output, one line per print"
      />
    </div>
  );
}

/** Trace table: the learner fills one row per value change; the server compares cell by cell. */
export function TraceTask({
  progressId,
  code,
  columns,
  rowCount,
  signedIn,
  passed,
  onPassed,
}: {
  progressId: string;
  code: string;
  columns: string[];
  rowCount: number;
  signedIn: boolean;
  passed: boolean;
  onPassed: () => void;
}) {
  const [cells, setCells] = useState<string[][]>(() => Array.from({ length: rowCount }, () => columns.map(() => "")));
  const [wrong, setWrong] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function check() {
    setBusy(true);
    setStatus("");
    try {
      const response = await checkLabTrace(progressId, cells);
      if (!response.ok) {
        setWrong(new Set());
        setStatus(response.message ?? "The table could not be checked.");
        return;
      }
      markLearningDirty();
      setWrong(new Set(response.data.wrong.map(([row, col]) => `${row}:${col}`)));
      if (response.data.correct) onPassed();
      setStatus(
        response.data.correct
          ? "Every cell matches the real trace."
          : `${response.data.wrong.length} cell${response.data.wrong.length === 1 ? "" : "s"} do not match. They are marked; try again.`,
      );
    } catch {
      setStatus("The table could not be checked. Try again when your connection returns.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 text-sm"><code>{code}</code></pre>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="pb-2 text-left text-xs text-muted-foreground">
            {rowCount} rows. Write <code>-</code> while a name does not exist yet.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-12 px-2 py-1 text-left font-medium text-muted-foreground">Step</th>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-2 py-1 text-left font-mono font-medium">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, r) => (
              <tr key={r}>
                <th scope="row" className="px-2 py-1 text-left font-normal tabular-nums text-muted-foreground">{r + 1}</th>
                {row.map((value, c) => (
                  <td key={c} className="px-2 py-1">
                    <input
                      value={value}
                      onChange={(event) => {
                        setCells((previous) => previous.map((line, i) => (i === r ? line.map((cell, j) => (j === c ? event.target.value : cell)) : line)));
                        setStatus("");
                      }}
                      aria-label={`Step ${r + 1}, ${columns[c]}`}
                      aria-invalid={wrong.has(`${r}:${c}`) || undefined}
                      spellCheck={false}
                      disabled={!signedIn}
                      className="h-9 w-full min-w-16 rounded-md border border-border bg-popover px-2 font-mono outline-none focus:border-primary focus:ring-2 focus:ring-primary-border aria-[invalid=true]:border-danger-border aria-[invalid=true]:bg-danger-subtle"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={check} disabled={!signedIn || busy} size="sm">
          {busy ? "Checking" : "Check table"}
        </Button>
        {passed ? (
          <Badge tone="good" className="gap-1"><CircleCheck className="h-3.5 w-3.5" /> Completed</Badge>
        ) : null}
        <p role="status" className="text-sm text-muted-foreground">{status}</p>
      </div>
    </div>
  );
}
