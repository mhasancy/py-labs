import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Fact = { label: string; value: ReactNode };

/** Two or three figures beside a page's title, one a row. The first row shares the title's first line. */
export function FactList({ facts, label, className, testId }: { facts: Fact[]; label?: string; className?: string; testId?: string }) {
  return (
    <dl aria-label={label} className={cn("divide-y divide-border-subtle", className)} data-testid={testId}>
      {facts.map((fact) => (
        <div key={fact.label} className="flex items-baseline justify-between gap-4 py-1.5 text-base">
          <dt className="text-muted-foreground">{fact.label}</dt>
          <dd className="font-semibold tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
