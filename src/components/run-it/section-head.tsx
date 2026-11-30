import type { ReactNode } from "react";
import { TypedText } from "@/components/flow/typed-text";
import { cn } from "@/lib/utils";

/**
 * A short plain line above a heading, only when it says something the heading
 * does not (which season, which module). Sentence case, never a decoration.
 */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-sm font-medium text-muted-foreground", className)}>{children}</p>;
}

/** The pointer: the one mark for "this is the current line". Decorative. */
export function Pointer({ className }: { className?: string }) {
  return <span className={cn("pointer", className)} aria-hidden="true" />;
}

/**
 * A section heading: the heading, one plain lede and an optional action on the
 * right. The heading carries `id` so the section can use `aria-labelledby`.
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
  /** `xl` opens a band on a public page; `md` is for sections inside a reading column or a tool page. */
  size?: "md" | "lg" | "xl";
  className?: string;
}) {
  return (
    // Beside its list it stands at the top of it, never at its foot.
    <div className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-4 self-start", className)}>
      <div className={cn("max-w-3xl", size === "md" ? "space-y-1.5" : "space-y-3")}>
        {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
        <Heading
          id={id}
          className={size === "xl" ? "text-headline" : size === "lg" ? "text-title" : "text-xl font-bold leading-snug tracking-tight"}
        >
          {size === "xl" && typeof title === "string" ? <TypedText text={title} when="view" /> : title}
        </Heading>
        {lede ? (
          <p className={cn("max-w-2xl text-muted-foreground", size === "xl" ? "text-lede" : "text-base leading-relaxed")}>{lede}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
