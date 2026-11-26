import type { ReactNode } from "react";
import { highlightPython } from "@/components/python-code";
import { cn } from "@/lib/utils";

export type CodeLine = string | { node: ReactNode; mark?: "bug" | "focus" } | { text: string; mark?: "bug" | "focus" };

/**
 * A static program in a Run it window: a file name bar, numbered and
 * highlighted lines, and an optional output well. Server-safe (no hooks), so
 * pages render it with no JavaScript and client demos reuse the same markup.
 * Colours come from the editor's `.cm-*` classes and the tokens only.
 */
export function CodeWindow({
  file,
  status,
  lines,
  output,
  footer,
  className,
  label,
}: {
  file: string;
  status?: ReactNode;
  lines: CodeLine[];
  output?: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Accessible name for the program; defaults to the file name. */
  label?: string;
}) {
  return (
    <figure
      className={cn("code-window overflow-hidden rounded-xl border border-border bg-popover shadow-card", className)}
      aria-label={label ?? file}
    >
      <figcaption className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
        <span className="truncate font-mono text-muted-foreground">{file}</span>
        {status ? <span className="shrink-0">{status}</span> : null}
      </figcaption>
      <pre className="cm-s-PyLabs overflow-x-auto py-3 font-mono text-code leading-relaxed text-syn-fg">
        <code>
          {lines.map((line, index) => {
            const mark = typeof line === "string" ? undefined : line.mark;
            const body =
              typeof line === "string"
                ? highlightPython(line)
                : "node" in line
                  ? line.node
                  : highlightPython(line.text);
            return (
              <span key={index} className="code-line" data-mark={mark}>
                {body}
                {"\n"}
              </span>
            );
          })}
        </code>
      </pre>
      {output !== undefined ? (
        <div className="border-t border-border-subtle bg-muted px-4 py-3 font-mono text-code text-syn-fg">
          {output}
        </div>
      ) : null}
      {footer ? <div className="border-t border-border-subtle px-4 py-3">{footer}</div> : null}
    </figure>
  );
}
