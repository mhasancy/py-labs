import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Fact = { label: string; value: ReactNode };

/** Two or three figures beside a page's title, one a row. The first row shares the title's first line. */
export function FactList({ facts, label, className, testId }: { facts: Fact[]; label?: string; className?: string; testId?: string }) {
  return (
    // As on staging (owner, 2026-12-01): a rule over every row and under the last, so the list stands as tall as the lede beside it.
    <dl aria-label={label} className={cn("border-b border-border-subtle", className)} data-testid={testId}>
      {facts.map((fact) => (
        <div key={fact.label} className="flex items-baseline justify-between gap-4 border-t border-border-subtle py-2 text-base">
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className="font-semibold tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
