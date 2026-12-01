import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./section-head";

/**
 * The head of a page: one title on the page ground, a plain lede, facts, actions
 * and an optional panel beside it from `lg`, closed by a single rule. No card
 * around it: the title is the page, not an item on it. Its rhythm and its lines
 * are one set for every page (trace.css, Page head). Server-safe. `id` names the
 * heading for the section's `aria-labelledby`.
 */
export function PageHero({
  id,
  crumbs,
  eyebrow,
  title,
  lede,
  facts,
  actions,
  panel,
  children,
  className,
  testId,
  size = "page",
}: {
  id: string;
  /** `<Crumbs>`, a server component, so the page brings it. */
  crumbs?: ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  /** One line of facts under the lede. */
  facts?: ReactNode;
  actions?: ReactNode;
  /** Figures, a checklist or a search field beside the heading from `lg`. */
  panel?: ReactNode;
  /** Extra content at the end of the heading's column. */
  children?: ReactNode;
  className?: string;
  testId?: string;
  /** `work` for pages people work on (dashboard, account, files, console). */
  size?: "page" | "work";
}) {
  return (
    <section aria-labelledby={id} data-testid={testId} className={cn("page-head", className)}>
      {crumbs}
      {eyebrow ? <Eyebrow className="mb-2">{eyebrow}</Eyebrow> : null}
      <div className={panel ? "frame" : undefined}>
        <div className="head-main min-w-0">
          <h1 id={id} className={size === "work" ? "text-work" : "text-page"}>
            {title}
          </h1>
          {lede ? <div className="head-lede text-base leading-relaxed text-muted-foreground">{lede}</div> : null}
          {facts ? <div className="head-facts text-sm text-muted-foreground">{facts}</div> : null}
          {actions ? <div className="head-actions">{actions}</div> : null}
          {children}
        </div>
        {panel ? <div className="head-panel">{panel}</div> : null}
      </div>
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
    <div className={cn("stat-strip", className)}>
    <dl
      aria-label={label}
      data-testid={testId}
      className={cn(
        "grid grid-cols-2",
        stats.length >= 7
          ? "sm:grid-cols-4"
          : stats.length === 6
          ? "sm:grid-cols-3 lg:grid-cols-6"
          : stats.length === 5
            ? "sm:grid-cols-3 lg:grid-cols-5"
            : stats.length === 4
              ? "sm:grid-cols-4"
              : stats.length === 3
                ? "sm:grid-cols-3"
                : null,
      )}
    >
      {stats.map((stat) => (
        <div key={stat.label}>
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className="mt-0.5 text-2xl font-bold tracking-tight tabular-nums text-foreground">{stat.value}</dd>
          {stat.hint ? <dd className="mt-0.5 text-xs leading-snug text-muted-foreground">{stat.hint}</dd> : null}
        </div>
      ))}
    </dl>
    </div>
  );
}

/** Loading shape of `PageHero`, for `loading.tsx` files. */
export function PageHeroSkeleton({ panel = false, size = "page", crumbs = false }: { panel?: boolean; size?: "page" | "work"; crumbs?: boolean }) {
  return (
    <div className="page-head">
      {crumbs ? <Skeleton className="mt-3 mb-5 h-4 w-56" /> : null}
      <div className={panel ? "frame" : undefined}>
        <div className="head-main">
          <Skeleton className={cn("w-3/4 max-w-lg", size === "work" ? "h-10" : "h-12")} />
          <Skeleton className="mt-4 h-5 w-full max-w-xl" />
        </div>
        {panel ? <Skeleton className="head-panel h-28 rounded-lg" /> : null}
      </div>
    </div>
  );
}
