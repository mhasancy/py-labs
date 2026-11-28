import type { ReactNode } from "react";

/** One entry in the lesson's jump navigation; `id` is the section's anchor. */
export type LessonSectionLink = { id: string; label: string };

/** A titled lesson section. The heading labels the region for assistive technology. */
export function LessonSection({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 space-y-5">
      <div className="space-y-2">
        <h2 id={`${id}-title`} className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          {title}
        </h2>
        {intro ? <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Small uppercase label above a block inside a card. */
export function BlockLabel({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "danger" | "success" | "primary" | "highlight" | "warning";
}) {
  const colour = {
    muted: "text-muted-foreground",
    danger: "text-danger-text",
    success: "text-success-text",
    primary: "text-primary-text",
    highlight: "text-highlight-text",
    warning: "text-warning-text",
  }[tone];
  return <p className={`text-xs font-bold uppercase tracking-wider ${colour}`}>{children}</p>;
}
