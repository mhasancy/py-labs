import { Suspense, type ReactNode } from "react";
import { inlineCode } from "./text";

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
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 space-y-4 xl:scroll-mt-20">
      <div className="space-y-1">
        <h2 id={`${id}-title`} className="text-title">
          {title}
        </h2>
        {intro ? <p className="measure text-base leading-relaxed text-muted-foreground">{inlineCode(intro)}</p> : null}
      </div>
      {/* A boundary per section: React hydrates a long lesson in slices and answers input between them. */}
      <Suspense fallback={null}>{children}</Suspense>
    </section>
  );
}

/** A short label above a block inside an activity. */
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
  return <p className={`text-sm font-semibold ${colour}`}>{children}</p>;
}
