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
import { Children, cloneElement, isValidElement, useId } from "react";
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
        "gap-0 rounded-lg border-border bg-card py-0 text-foreground shadow-none",
        "p-5",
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
  label?: string;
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
  // Without `htmlFor`, the label names the first child control: its own id,
  // or a generated one given to it (R7 axe "label", 2026-11-27).
  const generated = useId();
  let target = htmlFor;
  const content = htmlFor
    ? children
    : Children.map(children, (child) => {
        if (target !== undefined || !isValidElement<{ id?: string }>(child)) return child;
        target = child.props.id ?? generated;
        return child.props.id ? child : cloneElement(child, { id: target });
      });
  return (
    <div className="space-y-1.5">
      <Label htmlFor={target} className="text-sm font-medium">
        {label}
      </Label>
      {content}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-md border border-border bg-popover px-3 text-base md:text-sm outline-none placeholder:text-muted-foreground hover:border-muted-foreground focus:border-primary transition-colors duration-(--motion-quick)";

export function Input({
  className,
  ...rest
}: ComponentProps<typeof ShadInput>) {
  return (
    <ShadInput
      className={cn(
        "h-11 rounded-md border-border bg-popover shadow-none placeholder:text-muted-foreground hover:border-muted-foreground",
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
          "h-11 w-full rounded-md border border-border bg-popover px-3 text-base text-foreground shadow-none transition-colors duration-(--motion-quick) hover:border-muted-foreground md:text-sm",
          "data-[size=default]:h-11 data-[size=sm]:h-10",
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
        className="min-w-[var(--radix-select-trigger-width)] rounded-lg border border-border bg-popover p-1.5 shadow-card"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer rounded-md py-2 pr-8 pl-2.5 text-sm text-foreground focus:bg-muted focus:text-foreground"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </ShadSelect>
  );
}

/* --------------------------------------------------------------- layout */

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
    <div className="space-y-0.5 border-t border-border py-4">
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {Icon ? <Icon size={14} className="shrink-0" aria-hidden="true" /> : null}
        {label}
      </p>
      <p className="text-2xl font-bold tracking-tight tabular-nums text-foreground">{value}</p>
      {hint ? <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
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
    <div className="scope space-y-3 py-6">
      <p className="text-xl font-bold tracking-tight">{title}</p>
      <p className="max-w-lg text-base leading-relaxed text-muted-foreground">{body}</p>
      {action ? <div className="flex flex-wrap gap-2.5 pt-1">{action}</div> : null}
    </div>
  );
}

export { Label };
