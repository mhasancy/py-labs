import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all duration-200 ease-out outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger aria-invalid:ring-danger-border hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] cursor-pointer [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg]:transition-transform [&_svg]:duration-200 hover:[&_svg.lucide-arrow-right]:translate-x-1 hover:[&_svg.lucide-arrow-left]:-translate-x-1 hover:[&_svg:not(.lucide-arrow-right):not(.lucide-arrow-left)]:scale-110",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary hover:shadow-md hover:shadow-primary-border",
        destructive:
          "bg-danger text-danger-foreground shadow-sm hover:bg-danger hover:shadow-md hover:shadow-danger-border focus-visible:ring-danger-border",
        outline:
          "border border-primary-border bg-primary-subtle text-primary-text shadow-xs hover:border-primary hover:bg-primary hover:text-primary-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary hover:shadow-sm",
        warn:
          "border border-warning-border bg-warning-subtle text-warning-text shadow-xs hover:border-warning-border hover:bg-warning-subtle",
        "danger-outline":
          "border border-danger-border bg-danger-subtle text-danger-text shadow-xs hover:border-danger hover:bg-danger hover:text-danger-foreground",
        ghost:
          "hover:bg-accent hover:text-accent-foreground hover:shadow-xs",
        link: "text-primary-text underline-offset-4 hover:underline hover:translate-y-0",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
