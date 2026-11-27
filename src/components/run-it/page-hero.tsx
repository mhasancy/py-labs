import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./section-head";

/**
 * The Run it page hero for Tier 2 pages (R5): eyebrow, a large tight `h1`,
 * one lede, pill actions and an optional window panel on the right. The same
 * ground as the R4 heroes (`rounded-2xl` card section, 7/5 columns from `lg`).
 * Server-safe. `id` names the heading for the section's `aria-labelledby`.
 */
export function PageHero({
  id,
  eyebrow,
  title,
  lede,
  actions,
  panel,
  children,
  className,
  testId,
  size = "full",
}: {
  id: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  /** A `Window` (or any block) shown beside the heading from `lg`. */
  panel?: ReactNode;
  /** Extra content under the lede and actions (fact pills, a form). */
  children?: ReactNode;
  className?: string;
  testId?: string;
  /** `compact` for tool pages (playground, search) whose work area must stay near the fold. */
  size?: "full" | "compact";
}) {
  const compact = size === "compact";
  return (
    <section
      aria-labelledby={id}
      data-testid={testId}
      className={cn(
        "grid rounded-2xl border border-border bg-card",
        compact ? "gap-6 p-5 sm:p-6 lg:gap-8" : "gap-8 p-6 sm:p-8 lg:gap-12 lg:p-10",
        panel ? "lg:grid-cols-12 lg:items-center" : null,
        className,
      )}
    >
      <div className={cn("min-w-0", compact ? "space-y-3" : "space-y-4", panel ? "lg:col-span-7" : "max-w-3xl")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1
          id={id}
          className={cn("font-bold leading-snug tracking-tight", compact ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl")}
        >
          {title}
        </h1>
        {lede ? <div className="max-w-2xl text-base leading-relaxed text-muted-foreground">{lede}</div> : null}
        {actions ? <div className="flex flex-wrap items-center gap-3 pt-1">{actions}</div> : null}
        {children}
      </div>
      {panel ? <div className="min-w-0 lg:col-span-5">{panel}</div> : null}
    </section>
  );
}

/**
 * A Run it window: a mono label bar and a body, on the opaque `popover`
 * ground. `tone="primary"` gives the lit border the R4 heroes use for the
 * learner's own panel.
 */
export function Window({
  label,
  status,
  children,
  tone = "neutral",
  className,
  bodyClassName,
  testId,
}: {
  label: ReactNode;
  status?: ReactNode;
  children: ReactNode;
  tone?: "neutral" | "primary";
  className?: string;
  bodyClassName?: string;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cn(
        "overflow-hidden rounded-xl border bg-popover shadow-card",
        tone === "primary" ? "border-primary-border" : "border-border",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
        <span className="truncate font-mono text-muted-foreground">{label}</span>
        {status ? <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">{status}</span> : null}
      </div>
      <div className={cn("p-5", bodyClassName)}>{children}</div>
    </div>
  );
}

export type StripStat = { label: string; value: ReactNode; hint?: ReactNode };

/** The Run it stat strip: one bordered row of mono figures (dashboard, XP). */
export function StatStrip({
  stats,
  label,
  className,
  testId,
}: {
  stats: StripStat[];
  /** Accessible name for the list. */
  label?: string;
  className?: string;
  testId?: string;
}) {
  return (
    <dl
      aria-label={label}
      data-testid={testId}
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border",
        stats.length >= 4 ? "sm:grid-cols-4" : stats.length === 3 ? "sm:grid-cols-3" : null,
        className,
      )}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="bg-background p-4">
          <dt className="text-xs text-muted-foreground">{stat.label}</dt>
          <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-foreground">{stat.value}</dd>
          {stat.hint ? <dd className="mt-1 text-2xs text-muted-foreground">{stat.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** Loading shape of `PageHero`, for `loading.tsx` files. */
export function PageHeroSkeleton({ panel = false, size = "full" }: { panel?: boolean; size?: "full" | "compact" }) {
  const compact = size === "compact";
  return (
    <div
      className={cn(
        "grid rounded-2xl border border-border bg-card",
        compact ? "gap-6 p-5 sm:p-6 lg:gap-8" : "gap-8 p-6 sm:p-8 lg:gap-12 lg:p-10",
        panel ? "lg:grid-cols-12 lg:items-center" : null,
      )}
    >
      <div className={cn(compact ? "space-y-3" : "space-y-4", panel ? "lg:col-span-7" : "max-w-3xl")}>
        <Skeleton className="h-4 w-28" />
        <Skeleton className={cn("w-3/4 max-w-md", compact ? "h-8" : "h-10")} />
        <Skeleton className="h-4 w-full max-w-xl" />
        <Skeleton className="h-4 w-2/3 max-w-lg" />
      </div>
      {panel ? <Skeleton className="h-40 rounded-xl lg:col-span-5" /> : null}
    </div>
  );
}
