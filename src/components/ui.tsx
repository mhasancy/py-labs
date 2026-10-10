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
 *   2. The app's tones are semantic — good / warn / bad map to grading outcomes,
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
import {
  Select as ShadSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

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

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: Omit<ComponentProps<typeof ShadButton>, "variant" | "size"> & ButtonStyle) {
  return (
    <ShadButton
      variant={VARIANT_MAP[variant]}
      size={SIZE_MAP[size]}
      className={className}
      {...rest}
    />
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
        "gap-0 border-border bg-card py-0 text-foreground shadow-card",
        "p-5 glow-card hover-lift",
        className,
      )}
      {...rest}
    />
  );
}

/* ---------------------------------------------------------------- badge */

const TONES = {
  neutral: "bg-muted text-muted-foreground border-border-subtle",
  primary: "bg-primary-subtle text-primary-text border-primary-border shadow-sm shadow-primary-border",
  good: "bg-success-subtle text-success-text border-success-border",
  warn: "bg-warning-subtle text-warning-text border-warning-border",
  bad: "bg-danger-subtle text-danger-text border-danger-border",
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
      className={cn("rounded-full font-medium", TONES[tone], className)}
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
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-muted progress-shimmer",
        className,
      )}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full bg-primary transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- forms */

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export const inputClass =
  "h-10 w-full rounded-lg border border-border bg-popover px-3 text-base md:text-sm outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary-border transition-colors";

export function Input({
  className,
  ...rest
}: ComponentProps<typeof ShadInput>) {
  return (
    <ShadInput
      className={cn(
        "h-10 rounded-lg border-border bg-popover placeholder:text-muted-foreground",
        className,
      )}
      {...rest}
    />
  );
}

/* --------------------------------------------------------------- select */

export type SelectOption = {
  value: string;
  label: string;
};

/**
 * A themed select built on Radix's listbox. The trigger borrows the input
 * chrome, and the popup reuses the nav menu's card, blur and entrance
 * animation, so it never falls back to an OS-rendered dropdown. Passing `name`
 * still submits the value through a hidden native select for form actions.
 */
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  required,
  disabled,
  placeholder,
  id,
  className,
  "aria-label": ariaLabel,
  "data-testid": dataTestId,
}: {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  return (
    <ShadSelect
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      name={name}
      required={required}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        data-testid={dataTestId}
        className={cn(
          "h-10 w-full rounded-lg border border-border bg-popover px-3 text-base text-foreground shadow-none transition-colors md:text-sm",
          "data-[size=default]:h-10 data-[size=sm]:h-10",
          "",
          "focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary-border focus-visible:outline-none",
          "data-[placeholder]:text-muted-foreground",
          "[&_svg]:transition-transform [&_svg]:duration-200 data-[state=open]:[&_svg]:rotate-180",
          className,
        )}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        sideOffset={6}
        className="min-w-[var(--radix-select-trigger-width)] rounded-xl border border-border bg-card p-1.5 shadow-xl backdrop-blur-xl"
      >
        {options.map((option, index) => (
          <SelectItem
            key={option.value}
            value={option.value}
            style={{ animationDelay: `${index * 35}ms` }}
            className="animate-dropdown-item cursor-pointer rounded-md py-2 pr-8 pl-2.5 text-sm text-foreground focus:bg-accent focus:text-foreground"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </ShadSelect>
  );
}

/* --------------------------------------------------------------- layout */

export function PageHeader({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: string;
  title: string;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 flex-1 space-y-2">
        {eyebrow ? (
          <p className="inline-flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold tracking-wider text-primary-text uppercase backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl flex items-baseline gap-2">
          <span
            className="font-mono text-primary-text text-xl sm:text-2xl select-none opacity-80 font-bold shrink-0"
            aria-hidden="true"
          >
            &gt;
          </span>
          <span className="gradient-heading">{title}</span>
          <span
            className="terminal-cursor inline-block w-2.5 h-[1.15em] bg-primary align-middle ml-1 shrink-0"
            aria-hidden="true"
          />
        </h1>
        {lead ? (
          <div className="max-w-2xl text-sm text-muted-foreground sm:text-base leading-relaxed">{lead}</div>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:shrink-0 whitespace-nowrap">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  /** Optional leading icon, for scannable stat rows. */
  icon?: LucideIcon;
}) {
  return (
    <Card className="space-y-1.5 p-5 sm:p-6 hover-lift card-glow-top bg-card border-border">
      <p className="flex items-center gap-1.5 text-xs font-mono font-semibold tracking-wider text-primary-text uppercase">
        {Icon ? <Icon size={13} className="shrink-0" aria-hidden="true" /> : null}
        {"// "}
        {label}
      </p>
      <p className="text-2xl font-bold tabular-nums font-mono text-foreground">{value}</p>
      {hint ? <p className="text-xs text-muted-foreground leading-relaxed">{hint}</p> : null}
    </Card>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      {action}
    </Card>
  );
}

export { Label };
