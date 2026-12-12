"use client";

/**
 * Put-the-lines-in-order control shared by order-lines quiz questions and the
 * Lab's "Arrange the lines" step. Lines move with buttons; each move is
 * announced and focus follows the moved line.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui";
import { highlightPython } from "@/components/python-code";

export type OrderLine = { id: string; text: string };

export function OrderLines({
  lines,
  order,
  onChange,
  disabled,
  labelledBy,
  markedId,
  testId = "order-lines",
}: {
  lines: readonly OrderLine[];
  /** Line ids in their current order. */
  order: readonly string[];
  onChange: (order: string[]) => void;
  disabled?: boolean;
  /** Id of the element that names the list. */
  labelledBy: string;
  /** A line to mark as in the wrong place, for example the first wrong one. */
  markedId?: string;
  testId?: string;
}) {
  const text = new Map(lines.map((line) => [line.id, line.text]));
  const [announcement, setAnnouncement] = useState("");
  const [focusTarget, setFocusTarget] = useState<{ id: string; direction: "up" | "down" } | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (!focusTarget) return;
    const preferred = buttons.current.get(`${focusTarget.id}:${focusTarget.direction}`);
    const other = buttons.current.get(`${focusTarget.id}:${focusTarget.direction === "up" ? "down" : "up"}`);
    (preferred && !preferred.disabled ? preferred : other)?.focus({ preventScroll: true });
  }, [focusTarget]);

  function move(position: number, step: -1 | 1) {
    const target = position + step;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[position], next[target]] = [next[target], next[position]];
    onChange(next);
    setAnnouncement(`Line moved to position ${target + 1} of ${order.length}.`);
    setFocusTarget({ id: order[position], direction: step < 0 ? "up" : "down" });
  }

  return (
    <div className="space-y-2">
      <p className="text-base text-muted-foreground">Use the arrow buttons to move a line up or down. Indentation is part of each line.</p>
      <ol aria-labelledby={labelledBy} className="border-b border-border-subtle" data-testid={testId}>
        {order.map((id, position) => {
          const marked = id === markedId;
          return (
            <li
              key={id}
              className={`flex items-center gap-2 border-t py-1.5 ${marked ? "border-danger-border bg-danger-subtle" : "border-border-subtle"}`}
              data-testid={`${testId === "order-lines" ? "order-line" : `${testId}-line`}-${position}`}
              data-marked={marked ? "true" : undefined}
            >
              <span aria-hidden="true" className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">
                {position + 1}
              </span>
              <code className="cm-s-PyLabs min-w-0 flex-1 overflow-x-auto font-mono text-code whitespace-pre text-syn-fg">{highlightPython(text.get(id) ?? "")}</code>
              {marked ? <span className="shrink-0 text-xs font-medium text-danger-text">Not here yet</span> : null}
              <Button
                ref={(node: HTMLButtonElement | null) => {
                  if (node) buttons.current.set(`${id}:up`, node);
                  else buttons.current.delete(`${id}:up`);
                }}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move line ${position + 1} up`}
                disabled={disabled || position === 0}
                onClick={() => move(position, -1)}
              >
                <ArrowUp aria-hidden="true" className="h-4 w-4" />
              </Button>
              <Button
                ref={(node: HTMLButtonElement | null) => {
                  if (node) buttons.current.set(`${id}:down`, node);
                  else buttons.current.delete(`${id}:down`);
                }}
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Move line ${position + 1} down`}
                disabled={disabled || position === order.length - 1}
                onClick={() => move(position, 1)}
              >
                <ArrowDown aria-hidden="true" className="h-4 w-4" />
              </Button>
            </li>
          );
        })}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
