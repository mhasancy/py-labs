import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The small mono label above a Run it heading ("01", "The Lab", "Season"). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-xs font-medium uppercase tracking-wider text-primary-text", className)}>
      {children}
    </p>
  );
}

/**
 * A Run it section heading: eyebrow, a large tight heading, one plain lede and
 * an optional action on the right. The heading carries `id` so the section can
 * use `aria-labelledby`.
 */
export function SectionHead({
  id,
  eyebrow,
  title,
  lede,
  action,
  as: Heading = "h2",
  size = "lg",
  className,
}: {
  id: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  /** `md` for sections inside a reading column (reference entries, cheat sheets). */
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className={cn("max-w-2xl", size === "md" ? "space-y-2" : "space-y-3")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <Heading
          id={id}
          className={cn(
            "font-bold leading-snug tracking-tight",
            size === "md" ? "text-2xl" : "text-3xl sm:text-4xl",
          )}
        >
          {title}
        </Heading>
        {lede ? <p className="text-base leading-relaxed text-muted-foreground">{lede}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
