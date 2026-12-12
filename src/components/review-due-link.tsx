"use client";

import { useEffect, useState } from "react";
import Link from "@/components/link";
import { Repeat } from "lucide-react";
import { onReviewChange } from "@/lib/review-events";
import { NavTooltip } from "./nav-tooltip";

/** "6 questions due" or "1 question due", the part screen readers hear after "Review". */
export function dueLabel(count: number): string {
  return `${count} ${count === 1 ? "question" : "questions"} due`;
}

/**
 * Header link to /review while cards are due (WI-16). The server renders
 * `initialCount`; the review session and quiz results adjust it in this tab.
 * Hidden at 0. On a phone only the icon and the number show; the accessible
 * name is "Review 6 questions due" at every width.
 */
export function ReviewDueLink({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount);

  useEffect(
    () =>
      onReviewChange({
        answered: () => setCount((n) => Math.max(0, n - 1)),
        count: setCount,
      }),
    [],
  );

  if (count <= 0) return null;
  const shown = count > 99 ? "99+" : String(count);
  return (
    <NavTooltip label={`${dueLabel(count)} for review`}>
      <Link
        href="/review"
        className="tap flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border px-2 text-xs font-semibold text-foreground transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted"
        data-testid="link-review-due"
      >
        <Repeat size={12} className="text-muted-foreground" aria-hidden="true" />
        <span className="max-sm:sr-only">Review</span>
        <span className="tabular-nums text-primary-text" data-testid="review-due-count">{shown}</span>
        <span className="sr-only"> {count === 1 ? "question" : "questions"} due</span>
      </Link>
    </NavTooltip>
  );
}
