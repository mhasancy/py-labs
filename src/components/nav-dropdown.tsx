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
  Zap,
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
  zap: Zap,
};

export interface NavDropdownItem {
  href: string;
  label: string;
  description?: string;
  iconName?: string;
  badge?: string;
  /** Optional group heading; consecutive items sharing it render under one label. */
  section?: string;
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
  // Precompute group headings instead of mutating during render.
  const rows = items.map((item, idx) => ({
    item,
    showSection:
      Boolean(item.section) &&
      (idx === 0 || items[idx - 1].section !== item.section),
  }));

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors outline-hidden cursor-pointer select-none",
          active || open
            ? "text-primary-text bg-primary-subtle font-semibold"
            : "text-muted-foreground hover:bg-accent hover:text-foreground",
        )}
        aria-label={`${label} menu`}
      >
        {TriggerIcon && <TriggerIcon size={15} className="text-muted-foreground" />}
        <span>{label}</span>
        <ChevronDown
          size={13}
          className={cn(
            "transition-transform duration-200 text-muted-foreground",
            open && "rotate-180 text-primary-text",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={8}
        className="w-72 p-1.5 rounded-xl border border-border bg-card backdrop-blur-xl shadow-xl animate-in fade-in-0 zoom-in-95 z-50"
      >
        {rows.map(({ item, showSection }, idx) => {
          const Icon = item.iconName ? ICON_MAP[item.iconName] : undefined;
          return (
            <React.Fragment key={item.href}>
              {showSection ? (
                <div
                  className="px-2.5 pb-1 pt-2 text-3xs font-bold uppercase tracking-wider text-muted-foreground first:pt-1"
                  aria-hidden="true"
                >
                  {item.section}
                </div>
              ) : null}
              <DropdownMenuItem
                asChild
                className="animate-dropdown-item cursor-pointer rounded-md p-2 focus:bg-accent focus:text-foreground focus-visible:ring-2 focus-visible:ring-primary-border transition-colors"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <Link href={item.href} className="flex items-start gap-2.5 w-full">
                  {Icon && (
                    <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary-text">
                      <Icon size={14} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-foreground">
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="shrink-0 text-3xs font-bold text-primary-text bg-primary-subtle px-1.5 py-0.5 rounded-full">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-0.5 truncate text-2xs leading-tight text-muted-foreground">
                        {item.description}
                      </p>
                    )}
                  </div>
                </Link>
              </DropdownMenuItem>
            </React.Fragment>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
