import { ChevronRight } from "lucide-react";
import type { ErrorHelp } from "@/lib/error-help";

/**
 * "What does this mean?" under a failed Run (WI-11). Closed by default, so
 * Python's own message stays the first thing a learner reads, and it never
 * shows a fix for the exercise, only what the error kind means.
 */
export function ErrorHelpDetails({ help, said, className = "" }: { help: ErrorHelp; said?: string; className?: string }) {
  return (
    <details className={`group ${className}`} data-testid="error-help" data-kind={help.kind}>
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary-text transition-transform duration-(--motion-quick) ease-crisp group-open:rotate-90" />
        What does this mean?
      </summary>
      <div className="slide-up space-y-1 pt-2 text-sm">
        {said ? (
          <p className="m-0 text-muted-foreground">
            Python said: <code className="font-mono text-code text-foreground">{said}</code>
          </p>
        ) : null}
        <p className="m-0 font-semibold text-foreground">{help.title}</p>
        <p className="m-0 text-foreground">{help.text}</p>
        <p className="m-0 text-muted-foreground">{help.tip}</p>
      </div>
    </details>
  );
}
