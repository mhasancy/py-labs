import type { ReactNode } from "react";
import { TypedText } from "@/components/flow/typed-text";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./section-head";

/**
 * The head of a page: one title on the page ground, a plain lede, actions and
 * an optional panel beside it from `lg`, closed by a single rule. No card
 * around it: the title is the page, not an item on it. Server-safe. `id` names
 * the heading for the section's `aria-labelledby`.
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
  /** Extra content under the lede and actions (fact lines, a form). */
  children?: ReactNode;
  className?: string;
  testId?: string;
  /** `compact` for tool pages whose work area must stay near the fold. */
  size?: "full" | "compact";
}) {
  const compact = size === "compact";
  return (
    <section
      aria-labelledby={id}
      data-testid={testId}
      className={cn(
        "page-head grid border-b border-border",
        compact ? "gap-5 pb-6" : "gap-8 pb-10 lg:gap-12 lg:pb-14",
        panel ? "lg:grid-cols-12 lg:items-end" : null,
        className,
      )}
    >
      <div className={cn("min-w-0", compact ? "space-y-2" : "space-y-4", panel ? "lg:col-span-7" : "max-w-4xl")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <h1 id={id} className={compact ? "text-page" : "text-headline"}>
          {!compact && typeof title === "string" ? <TypedText text={title} when="nav" /> : title}
        </h1>
        {lede ? (
          <div className={cn("max-w-2xl text-muted-foreground", compact ? "text-base leading-relaxed" : "text-lede")}>{lede}</div>
        ) : null}
        {actions ? <div className="flex flex-wrap items-center gap-2.5 pt-1">{actions}</div> : null}
        {children}
      </div>
      {panel ? <div className="min-w-0 lg:col-span-5">{panel}</div> : null}
    </section>
  );
}

/**
 * A window: a label bar and a body. Used for things that are windows (a form, an
 * editor, a list the learner works in), never as a wrapper for text.
 * `tone="primary"` lights the border for the learner's own panel.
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
        "overflow-hidden rounded-lg border bg-popover",
        tone === "primary" ? "border-primary-border" : "border-border",
        className,
      )}
    >
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-border px-4 text-sm">
        <span className="truncate font-semibold text-foreground">{label}</span>
        {status ? <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">{status}</span> : null}
      </div>
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </div>
  );
}

export type StripStat = { label: string; value: ReactNode; hint?: ReactNode };

/** A row of figures between two rules, in reading order. Figures sit on the page, not in boxes. */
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
        "grid grid-cols-2 overflow-hidden border-y border-border",
        stats.length >= 6
          ? "sm:grid-cols-3 lg:grid-cols-6"
          : stats.length === 5
            ? "sm:grid-cols-3 lg:grid-cols-5"
            : stats.length === 4
              ? "sm:grid-cols-4"
              : stats.length === 3
                ? "sm:grid-cols-3"
                : null,
        className,
      )}
    >
      {stats.map((stat) => (
        // The -1px margins hide the outer rules, whatever the column count.
        <div key={stat.label} className="-mb-px -ml-px border-b border-l border-border px-4 py-4">
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">{stat.value}</dd>
          {stat.hint ? <dd className="mt-0.5 text-xs leading-snug text-muted-foreground">{stat.hint}</dd> : null}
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
        "grid border-b border-border",
        compact ? "gap-5 pb-6" : "gap-8 pb-10 lg:gap-12 lg:pb-14",
        panel ? "lg:grid-cols-12 lg:items-end" : null,
      )}
    >
      <div className={cn(compact ? "space-y-2" : "space-y-4", panel ? "lg:col-span-7" : "max-w-4xl")}>
        <Skeleton className={cn("w-3/4 max-w-lg", compact ? "h-12" : "h-14")} />
        <Skeleton className="h-5 w-full max-w-xl" />
        <Skeleton className="h-5 w-2/3 max-w-lg" />
      </div>
      {panel ? <Skeleton className="h-40 rounded-lg lg:col-span-5" /> : null}
    </div>
  );
}
