"use client";

/**
 * What a Lab task offers once its written hints run out (WI-21), in order:
 * put one working answer's lines back in order, then reveal that answer one
 * line at a time. The shuffled lines come from the server only when asked for;
 * the solved order never reaches the page before it is earned.
 */
import { useId, useRef, useState, useEffect } from "react";
import { AlertTriangle, ListOrdered, Loader2 } from "lucide-react";
import { NumberedPre } from "@/components/python-code";
import { Button } from "@/components/ui";
import { ConfirmModal } from "@/components/confirm-modal";
import { OrderLines, type OrderLine } from "@/components/order-lines";
import { checkLabOrder, revealLabSolutionLines, startLabArrange } from "@/app/actions/learn";

type Props = {
  exerciseId: string;
  /** The learner has already viewed this task's solution before. */
  solutionViewed: boolean;
  /** Puts code in the task's editor. */
  onUseCode: (code: string) => void;
  /** Called after each line reveal was recorded on the server. */
  onRevealed: () => void;
};

export function StuckHelp({ exerciseId, solutionViewed, onUseCode, onRevealed }: Props) {
  const headingId = useId();
  const listId = useId();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const [opened, setOpened] = useState(false);
  const [lines, setLines] = useState<OrderLine[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [markedId, setMarkedId] = useState<string | undefined>(undefined);
  const [solved, setSolved] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [revealed, setRevealed] = useState<{ code: string; shown: number } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState<null | "next" | "all">(null);
  const [viewed, setViewed] = useState(solutionViewed);

  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    setPending(true);
    setFailure(null);
    try {
      return await work();
    } catch {
      if (mounted.current) setFailure("That could not be loaded. Check your connection and try again.");
      return undefined;
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  async function open() {
    const result = await run(() => startLabArrange(exerciseId));
    if (!result || !mounted.current) return;
    if (!result.ok) {
      setFailure(result.message);
      return;
    }
    setOpened(true);
    setTotal(result.data.total);
    setLines(result.data.lines);
    setOrder(result.data.lines?.map((line) => line.id) ?? []);
    setMessage(result.data.lines ? "" : "This answer is too short or too long to arrange, so you can reveal it one line at a time instead.");
  }

  async function checkOrder() {
    const result = await run(() => checkLabOrder({ taskId: exerciseId, order }));
    if (!result || !mounted.current) return;
    if (!result.ok) {
      setFailure(result.message);
      return;
    }
    if (result.data.correct && result.data.code !== undefined) {
      setSolved(true);
      setMarkedId(undefined);
      setMessage("That order is right. The code is now in the editor, so press Run checks to try it.");
      onUseCode(result.data.code);
      return;
    }
    const position = result.data.firstWrong;
    setMarkedId(order[position]);
    setMessage(`Line ${position + 1} is the first line out of place. The lines above it are right.`);
  }

  async function reveal(count: number) {
    const result = await run(() => revealLabSolutionLines({ taskId: exerciseId, count }));
    if (!result || !mounted.current) return;
    if (!result.ok) {
      setFailure(result.message);
      return;
    }
    setViewed(true);
    setTotal(result.data.total);
    setRevealed({ code: result.data.code, shown: result.data.shown });
    onRevealed();
  }

  const nextCount = (revealed?.shown ?? 0) + 1;
  const allShown = revealed !== null && revealed.shown >= total;
  const askThenReveal = (which: "next" | "all") => {
    if (viewed) void reveal(which === "all" ? Math.max(total, 1) : nextCount);
    else setConfirmOpen(which);
  };

  return (
    <section aria-labelledby={headingId} className="mt-3 space-y-2 rounded-md border border-border px-3 py-3" data-testid="stuck-help">
      <p id={headingId} className="m-0 text-sm font-semibold text-foreground">Still stuck?</p>
      {!opened ? (
        <>
          <p className="m-0 text-sm text-muted-foreground">
            Put the lines of one working answer in the right order. You see no answer until you try.
          </p>
          <Button type="button" variant="outline" onClick={() => void open()} disabled={pending} data-testid="button-arrange">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ListOrdered className="h-4 w-4" aria-hidden="true" />}
            Arrange the lines
          </Button>
        </>
      ) : null}

      {opened && lines && !solved ? (
        <div className="space-y-2">
          <p id={listId} className="m-0 text-sm text-muted-foreground">
            Arrange these lines into a program that passes the checks.
          </p>
          <OrderLines lines={lines} order={order} onChange={(next) => { setOrder(next); setMarkedId(undefined); }} disabled={pending} labelledBy={listId} markedId={markedId} testId="arrange-lines" />
          <Button type="button" onClick={() => void checkOrder()} disabled={pending} data-testid="button-check-order">
            Check the order
          </Button>
        </div>
      ) : null}

      <p className="m-0 min-h-5 text-sm text-muted-foreground" role="status" aria-live="polite" data-testid="text-arrange-status">
        {message}
      </p>
      {failure ? (
        <p className="m-0 text-sm font-medium text-danger-text" role="alert" data-testid="text-stuck-error">{failure}</p>
      ) : null}

      {opened ? (
        <div className="space-y-2">
          {revealed ? (
            <>
              <p className="m-0 text-sm text-muted-foreground" data-testid="text-lines-shown">
                {`Line ${revealed.shown} of ${total}`}
              </p>
              <NumberedPre
                code={revealed.code}
                className="rounded-md border border-border bg-code-ground font-mono text-code text-foreground select-none"
                onCopy={(event) => event.preventDefault()}
                data-testid="text-revealed-lines"
              >
                {revealed.code}
              </NumberedPre>
            </>
          ) : null}
          {!allShown ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" onClick={() => askThenReveal("next")} disabled={pending} data-testid="button-next-line">
                Show the next line
              </Button>
              <Button type="button" variant="ghost" onClick={() => askThenReveal("all")} disabled={pending} data-testid="button-show-all">
                Show all
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <ConfirmModal
        open={confirmOpen !== null}
        onOpenChange={(next) => { if (!next) setConfirmOpen(null); }}
        title="Reveal the Answer?"
        description="Revealing any line counts as viewing the solution, so a later pass is saved as practice, not completion. Your XP does not change."
        confirmText={confirmOpen === "all" ? "Show all" : "Show the next line"}
        cancelText="Keep trying"
        tone="warn"
        icon={AlertTriangle}
        onConfirm={() => {
          const which = confirmOpen;
          setConfirmOpen(null);
          void reveal(which === "all" ? Math.max(total, 1) : nextCount);
        }}
      />
    </section>
  );
}
