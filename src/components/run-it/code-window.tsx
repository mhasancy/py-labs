import type { ReactNode } from "react";
import { highlightPython } from "@/components/python-code";
import { cn } from "@/lib/utils";

/** `bug` and `focus` tint a line, `now` puts the pointer on it. */
export type CodeMark = "bug" | "focus" | "now";
/** `values` are what the line's variables held after it ran, shown at its end like a trace table. */
export type CodeLine =
  | string
  | { node: ReactNode; mark?: CodeMark; values?: string }
  | { text: string; mark?: CodeMark; values?: string };

/**
 * A static program in a window: a file name bar, a numbered gutter with the
 * pointer, highlighted lines, and an optional output well. Server-safe (no
 * hooks), so pages render it with no JavaScript and client demos reuse the same
 * markup. Colours come from the editor's `.cm-*` classes and the tokens only.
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
      className={cn("code-window overflow-hidden rounded-lg border border-border bg-code-ground text-foreground", className)}
      aria-label={label ?? file}
    >
      <figcaption className="flex min-h-10 items-center justify-between gap-3 border-b border-border px-4 text-xs">
        <span className="truncate font-mono text-foreground">{file}</span>
        {status ? <span className="shrink-0">{status}</span> : null}
      </figcaption>
      {/* Long lines scroll sideways, so the pane takes the keyboard. */}
      <pre tabIndex={0} role="region" aria-label={`${file}, code`} className="cm-s-PyLabs overflow-x-auto py-3 font-mono text-code leading-relaxed text-syn-fg">
        <code className="block w-max min-w-full">
          {lines.map((line, index) => {
            const mark = typeof line === "string" ? undefined : line.mark;
            const values = typeof line === "string" ? undefined : line.values;
            const body =
              typeof line === "string"
                ? highlightPython(line)
                : "node" in line
                  ? line.node
                  : highlightPython(line.text);
            return (
              <span key={index} className="code-line" data-mark={mark}>
                {body}
                {values ? <span className="trace-value ml-4">{values}</span> : null}
                {"\n"}
              </span>
            );
          })}
        </code>
      </pre>
      {output !== undefined ? (
        <div className="border-t border-border bg-muted px-4 py-3 font-mono text-code text-syn-fg">{output}</div>
      ) : null}
      {footer ? <div className="border-t border-border px-4 py-3">{footer}</div> : null}
    </figure>
  );
}
