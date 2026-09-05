"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  Award,
  BookOpen,
  RotateCcw,
  Sparkles,
  Compass,
  FileText,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, LucideIcon> = {
  award: Award,
  "book-open": BookOpen,
  "rotate-ccw": RotateCcw,
  sparkles: Sparkles,
  compass: Compass,
  "file-text": FileText,
  trophy: Trophy,
};

export interface NavDropdownItem {
  href: string;
  label: string;
  description?: string;
  iconName?: string;
  badge?: string;
}

export interface NavDropdownProps {
  label: string;
  items: NavDropdownItem[];
  iconName?: string;
  active?: boolean;
}

export function NavDropdown({
  label,
  items,
  iconName,
  active = false,
}: NavDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const TriggerIcon = iconName ? ICON_MAP[iconName] : undefined;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors outline-hidden cursor-pointer select-none",
          active || open
            ? "text-primary bg-primary/10 font-semibold"
            : "text-muted-fg hover:bg-accent hover:text-fg",
        )}
        aria-label={`${label} menu`}
      >
        {TriggerIcon && <TriggerIcon size={15} className="text-muted-fg" />}
        <span>{label}</span>
        <ChevronDown
          size={13}
          className={cn(
            "transition-transform duration-200 text-muted-fg/80",
            open && "rotate-180 text-primary",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={8}
        className="w-72 p-1.5 rounded-xl border border-border/80 bg-card/95 backdrop-blur-xl shadow-xl animate-in fade-in-0 zoom-in-95 z-50"
      >
        {items.map((item, idx) => {
          const Icon = item.iconName ? ICON_MAP[item.iconName] : undefined;
          return (
            <DropdownMenuItem
              key={item.href}
              asChild
              className="animate-dropdown-item cursor-pointer rounded-lg p-2 focus:bg-accent focus:text-fg transition-colors"
              style={{ animationDelay: `${idx * 45}ms` }}
            >
              <Link href={item.href} className="flex items-start gap-2.5 w-full">
                {Icon && (
                  <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Icon size={14} />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-fg">{item.label}</span>
                    {item.badge && (
                      <span className="text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  {item.description && (
                    <p className="text-[11px] text-muted-fg leading-tight truncate mt-0.5">
                      {item.description}
                    </p>
                  )}
                </div>
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
