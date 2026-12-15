import { Suspense, type ReactNode } from "react";
import { inlineCode } from "./text";

/** One entry in the lesson's jump navigation; `id` is the section's anchor. */
export type LessonSectionLink = { id: string; label: string };

/**
 * A titled lesson section. The heading labels the region for assistive technology.
 *
 * `eager` drops the section's Suspense boundary. Use it for a section that opens
 * the page: React streams a large finished boundary after the shell and swaps
 * it in later, and with no fallback the page below it jumps (measured shift 0.12
 * on the Concept section of lessons without activities).
 */
export function LessonSection({
  id,
  title,
  intro,
  eager = false,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  eager?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 space-y-block xl:scroll-mt-20">
      <div>
        <h2 id={`${id}-title`} className="text-title">
          {title}
        </h2>
        {intro ? <p className="measure text-base text-muted-foreground">{inlineCode(intro)}</p> : null}
      </div>
      {/* A boundary per section: React hydrates a long lesson in slices and answers input between them. */}
      {eager ? children : <Suspense fallback={null}>{children}</Suspense>}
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
