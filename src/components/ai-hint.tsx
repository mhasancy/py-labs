"use client";

import { useState } from "react";
import { Loader2, MessageCircleQuestion } from "lucide-react";
import { requestAiHint } from "@/app/actions/ai-hint";
import { Button } from "@/components/ui";

type Answer = { hint: string; ai: boolean; message?: string };

type AiHintProps = {
  exerciseId: string;
  /** The code and the Python error of the failed check ("" when only the output was wrong). */
  code: string;
  error: string;
  /** Written hints already on the card. */
  shown: number;
  /** A written hint came back in place of an AI hint: add it to the card's list. */
  onWrittenHint: (index: number, hint: string) => void;
};

/**
 * "Ask AI for a hint" under a failed exercise check (WI-14). The server
 * decides between a model hint and the next written hint; the answer is
 * shown as plain text, never as HTML.
 */
export function AiHint({ exerciseId, code, error, shown, onWrittenHint }: AiHintProps) {
  const [pending, setPending] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const ask = async () => {
    if (pending) return;
    setPending(true);
    setFailure(null);
    try {
      const result = await requestAiHint({ exerciseId, code, error, shown });
      if (!result.ok) {
        setFailure(result.message);
        return;
      }
      const { hint, source, index, left: remaining } = result.data;
      if (typeof remaining === "number") setLeft(remaining);
      if (source === "written" && typeof index === "number") {
        onWrittenHint(index, hint);
        setAnswer({ hint: "", ai: false, message: result.message });
        return;
      }
      setAnswer({ hint, ai: source !== "written", message: result.message });
    } catch {
      setFailure("The hint could not be loaded. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mt-3 space-y-2" data-testid="ai-hint">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => void ask()} disabled={pending} data-testid="button-ai-hint">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MessageCircleQuestion className="h-4 w-4" aria-hidden="true" />}
          {pending ? "Thinking..." : "Ask AI for a hint"}
        </Button>
        {left !== null ? (
          <span className="text-sm text-muted-foreground" data-testid="text-ai-hints-left">
            {left === 1 ? "1 AI hint left today" : `${left} AI hints left today`}
          </span>
        ) : null}
      </div>
      <div role="status" aria-live="polite" className="space-y-2">
        {answer?.message ? <p className="m-0 text-sm text-muted-foreground" data-testid="text-ai-hint-message">{answer.message}</p> : null}
        {answer?.hint ? (
          <div className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground" data-testid="text-ai-hint">
            <span className="mr-1 font-semibold text-foreground">{answer.ai ? "AI hint:" : "Hint:"}</span>
            {answer.hint}
            {answer.ai ? (
              <p className="m-0 pt-1 text-sm">AI can be wrong. If it does not help, try the next written hint.</p>
            ) : null}
          </div>
        ) : null}
      </div>
      {failure ? (
        <p className="m-0 text-sm font-medium text-danger-text" role="alert" data-testid="text-ai-hint-error">{failure}</p>
      ) : null}
    </div>
  );
}
