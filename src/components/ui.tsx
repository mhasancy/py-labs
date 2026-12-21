/**
 * The app-level UI kit, now built on shadcn/ui.
 *
 * Pages never import shadcn directly. They import these six or seven names, and
 * this file is the single adapter between the app's vocabulary
 * (`<Badge tone="good">`, `<Button variant="danger">`) and shadcn's
 * (`variant="outline"`, `variant="destructive"`). Two reasons for the indirection:
 *
 *   1. shadcn components are copied into the repo, so they get regenerated. An
 *      adapter means `shadcn add --overwrite` never touches call sites.
 *   2. The app's tones are semantic, good / warn / bad map to grading outcomes,
 *      not to a design-system variant list. Keeping that mapping in one place
 *      stops it from drifting across 30 pages.
 *
 * Progress and the layout helpers stay hand-written on purpose: they render on
 * the server with zero JavaScript, and the course page draws 29 of them.
 */
import { Badge as ShadBadge } from "@/components/ui/badge";
import { Button as ShadButton, buttonVariants } from "@/components/ui/button";
import { Card as ShadCard } from "@/components/ui/card";
import { Input as ShadInput } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import Link from "@/components/link";
import { LoaderCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Children, cloneElement, isValidElement, useId } from "react";
import type { ComponentProps, ReactNode } from "react";

/* --------------------------------------------------------------- spinner */

/**
 * Work in progress. Decorative: the words beside it (a button label, a status
 * line) say what is happening. Reduced or paused motion holds it still.
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      data-slot="spinner"
      aria-hidden="true"
      className={cn("size-4 shrink-0 animate-spin", className)}
    />
  );
}

/* --------------------------------------------------------------- buttons */

const VARIANT_MAP = {
  primary: "default",
  secondary: "secondary",
  outline: "outline",
  ghost: "ghost",
  danger: "destructive",
  "danger-outline": "danger-outline",
  warn: "warn",
  link: "link",
  /** On the brand field only. */
  inverse: "inverse",
  "inverse-outline": "inverse-outline",
} as const;

const SIZE_MAP = {
  xs: "xs",
  sm: "sm",
  md: "default",
  lg: "lg",
  icon: "icon",
  "icon-xs": "icon-xs",
  "icon-sm": "icon-sm",
  "icon-lg": "icon-lg",
} as const;

type ButtonStyle = {
  variant?: keyof typeof VARIANT_MAP;
  size?: keyof typeof SIZE_MAP;
};

/** For the rare element that must be an anchor or a label but look like a button. */
export function buttonClass({
  variant = "primary",
  size = "md",
}: ButtonStyle = {}) {
  return buttonVariants({
    variant: VARIANT_MAP[variant],
    size: SIZE_MAP[size],
  });
}

/**
 * `pending` is the button's own work in flight: it is disabled and busy, and a
 * Spinner stands where its icon was, so the label and the width hold still.
 */
export function Button({
  variant = "primary",
  size = "md",
  pending = false,
  disabled,
  className,
  children,
  ...rest
}: Omit<ComponentProps<typeof ShadButton>, "variant" | "size"> &
  ButtonStyle & { pending?: boolean }) {
  const small = size === "xs" || size === "icon-xs";
  return (
    <ShadButton
      variant={VARIANT_MAP[variant]}
      size={SIZE_MAP[size]}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={cn(pending && "[&>svg:not([data-slot=spinner])]:hidden", className)}
      {...rest}
    >
      {/* With asChild the Slot takes exactly one child, so the spinner only joins a real button. */}
      {pending && !rest.asChild ? (
        <>
          <Spinner className={small ? "size-3" : undefined} />
          {children}
        </>
      ) : (
        children
      )}
    </ShadButton>
  );
}

/**
 * `asChild` lets shadcn's Button render the Next.js <Link>, so prefetching and
 * client-side navigation survive the styling.
 */
export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: ComponentProps<typeof Link> & ButtonStyle) {
  return (
    <ShadButton
      asChild
      variant={VARIANT_MAP[variant]}
      size={SIZE_MAP[size]}
      className={className}
    >
      <Link {...rest} />
    </ShadButton>
  );
}

/* ----------------------------------------------------------------- card */

export function Card({ className, ...rest }: ComponentProps<typeof ShadCard>) {
  return (
    <ShadCard
      className={cn(
        // shadcn's Card ships its own vertical rhythm (gap-6 py-6). The app
        // controls padding per surface, so both are reset here.
        "gap-0 rounded-lg border-border bg-card py-0 text-foreground shadow-none",
        "p-panel",
        className,
      )}
      {...rest}
    />
  );
}

/* ---------------------------------------------------------------- badge */

const TONES = {
  neutral: "bg-muted text-muted-foreground border-border-subtle",
  primary: "bg-primary-subtle text-primary-text border-primary-border",
  good: "bg-success-subtle text-success-text border-success-border",
  warn: "bg-warning-subtle text-warning-text border-warning-border",
  bad: "bg-danger-subtle text-danger-text border-danger-border",
  // Gate G2 (owner 2026-12-19): a third category and a second emphasis.
  info: "bg-info-subtle text-info-text border-info-border",
  highlight: "bg-highlight-subtle text-highlight-text border-highlight-border",
} as const;

export function Badge({
  tone = "neutral",
  className,
  ...rest
}: Omit<ComponentProps<typeof ShadBadge>, "variant"> & {
  tone?: keyof typeof TONES;
}) {
  return (
    <ShadBadge
      variant="outline"
      // TONES holds static class strings; the linter cannot follow the lookup.
      // eslint-disable-next-line shadcn/require-static-classes
      className={cn("rounded-sm px-1.5 font-medium", TONES[tone], className)}
      {...rest}
    />
  );
}

/* ------------------------------------------------------------- progress */

/**
 * Hand-written rather than shadcn's Radix progress: this renders inside server
 * components (the course page draws one per module, the dashboard one per
 * module again) and a Radix version would ship a client island for each.
 */
export function Progress({
  value,
  className,
  label,
}: {
  value: number;
  className?: string;
  /** The bar's accessible name: what is being measured. */
  label: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-border",
        className,
      )}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-(--motion-slow) ease-settle"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- forms */

type ControlProps = {
  id?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
};

export function Field({
  label,
  htmlFor,
  hint,
  note,
  noteId,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  /** A short rule beside the label. Give the control `aria-describedby={noteId}`. */
  note?: string;
  noteId?: string;
  /** What is wrong with this field's value. Marks the control invalid and names it. */
  error?: string | null;
  children: ReactNode;
}) {
  // The label names the control: the child with `htmlFor` as its id, or the
  // first child, given a generated id when it has none (R7 axe "label",
  // 2026-11-27). An error is tied to that same control.
  const generated = useId();
  const errorId = error ? `${generated}-error` : undefined;
  // A hint is read with its control, as an error is (WCAG 1.3.1, 2026-12-21).
  const hintId = hint ? `${generated}-hint` : undefined;
  let target = htmlFor;
  let wired = false;
  const content = Children.map(children, (child) => {
    if (wired || !isValidElement<ControlProps>(child)) return child;
    if (htmlFor && child.props.id !== htmlFor) return child;
    wired = true;
    const id = child.props.id ?? generated;
    target = id;
    if (child.props.id && !errorId && !hintId) return child;
    const describedBy = [child.props["aria-describedby"], hintId, errorId].filter(Boolean).join(" ");
    return cloneElement(child, {
      id,
      ...(errorId ? { "aria-invalid": true } : {}),
      ...(describedBy ? { "aria-describedby": describedBy } : {}),
    });
  });
  return (
    <div className="space-y-1.5">
      {note ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Label htmlFor={target} className="text-sm font-medium">
            {label}
          </Label>
          <span id={noteId} className="text-xs text-muted-foreground">
            {note}
          </span>
        </div>
      ) : (
        <Label htmlFor={target} className="text-sm font-medium">
          {label}
        </Label>
      )}
      {content}
      {hint ? (
        <p id={hintId} className="measure text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The one skin of a field: a one-line input, a native field and a textarea share it. */
const fieldSkin =
  "w-full rounded-md border border-input bg-popover px-3 text-base text-foreground shadow-none outline-none transition-colors duration-(--motion-quick) placeholder:text-muted-foreground hover:border-muted-foreground focus-visible:border-primary aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-50";

export const inputClass = cn(fieldSkin, "h-11 pointer-fine:h-10");

export function Input({
  className,
  ...rest
}: ComponentProps<typeof ShadInput>) {
  return <ShadInput className={cn(inputClass, className)} {...rest} />;
}

export const textareaClass = cn(fieldSkin, "min-h-24 py-2");

export function Textarea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(textareaClass, className)} {...rest} />;
}

/* -------------------------------------------------------------- callout */

const CALLOUT_TONES = {
  primary: { box: "border-primary-border bg-primary-subtle", mark: "text-primary-text" },
  success: { box: "border-success-border bg-success-subtle", mark: "text-success-text" },
  warning: { box: "border-warning-border bg-warning-subtle", mark: "text-warning-text" },
  danger: { box: "border-danger-border bg-danger-subtle", mark: "text-danger-text" },
  highlight: { box: "border-highlight-border bg-highlight-subtle", mark: "text-highlight-text" },
  info: { box: "border-info-border bg-info-subtle", mark: "text-info-text" },
} as const;

/**
 * A note set apart from the text around it (DESIGN_SYSTEM.md, Steps): the
 * family's tint and border, its label and icon in the family's text colour,
 * the sentences in ink. Pick the tone by meaning: an error is `danger`.
 */
export function Callout({
  tone = "primary",
  title,
  icon: Icon,
  role,
  className,
  children,
  ...rest
}: Omit<ComponentProps<"div">, "title" | "role"> & {
  tone?: keyof typeof CALLOUT_TONES;
  title?: ReactNode;
  icon?: LucideIcon;
  /** `alert` for an error that just appeared, `status` for news of a finished action. */
  role?: "alert" | "status";
}) {
  // CALLOUT_TONES holds static class strings; the linter cannot follow the lookup.
  const colours = CALLOUT_TONES[tone];
  return (
    <div
      role={role}
      // eslint-disable-next-line shadcn/require-static-classes
      className={cn("flex items-start gap-2 rounded-md border px-3 py-2 text-base text-foreground", colours.box, className)}
      {...rest}
    >
      {/* eslint-disable-next-line shadcn/require-static-classes */}
      {Icon ? <Icon aria-hidden="true" className={cn("mt-1 size-4 shrink-0", colours.mark)} /> : null}
      <div className="min-w-0 flex-1 space-y-1">
        {/* eslint-disable-next-line shadcn/require-static-classes */}
        {title ? <p className={cn("font-semibold", colours.mark)}>{title}</p> : null}
        {children}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- layout */

export function EmptyState({
  title,
  body,
  action,
  icon: Icon,
}: {
  title: string;
  body: string;
  action?: ReactNode;
  /** A small picture of what will appear here (redesign plan part 3, 2026-12-20). */
  icon?: LucideIcon;
}) {
  return (
    <div className="space-y-3 py-block">
      {Icon ? <Icon aria-hidden="true" className="size-6 text-primary-text" /> : null}
      <p className="text-subtitle">{title}</p>
      <p className="max-w-lg text-base text-muted-foreground">{body}</p>
      {action ? <div className="flex flex-wrap gap-2 pt-1">{action}</div> : null}
    </div>
  );
}

export { Label };
