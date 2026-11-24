"use client";

import * as React from "react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Shield, LogOut, ChevronDown } from "lucide-react";
import { PROFILE_NAV } from "@/components/shell/nav-items";
import { signOut } from "@/app/actions/sign-out";
import { cn } from "@/lib/utils";

export interface UserNavDropdownProps {
  user: {
    id: number;
    name: string;
    username?: string | null;
    email: string;
    role: string;
  };
  /**
   * A real account email (verified Google address). Accounts created with a
   * username only carry a reserved `.invalid` placeholder, which the server
   * passes through as null so the dropdown falls back to `@username`.
   */
  displayEmail?: string | null;
}

export function UserNavDropdown({ user, displayEmail }: UserNavDropdownProps) {
  const [open, setOpen] = React.useState(false);
  const firstName = user.name.trim().split(" ")[0] || "User";
  // Just the first letter of the first name, per the compact avatar design.
  const initial = firstName[0]?.toUpperCase() ?? "U";

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-xs font-semibold text-foreground shadow-xs transition-all hover:border-border hover:bg-muted focus:outline-hidden focus:ring-2 focus:ring-primary-border cursor-pointer select-none",
          open && "border-primary-border bg-primary-subtle",
        )}
        data-testid="link-account"
        aria-label={`Account menu for ${initial} ${user.name}`}
      >
        <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-2xs font-extrabold text-primary-text">
          {initial}
        </span>
        {" "}
        <span className="hidden xl:inline max-w-[80px] truncate">{firstName}</span>
        <ChevronDown
          size={12}
          className={cn(
            "text-muted-foreground transition-transform duration-200",
            open && "rotate-180 text-primary-text",
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-56 p-1.5 rounded-xl border border-border bg-card backdrop-blur-xl shadow-xl animate-in fade-in-0 zoom-in-95 z-50"
      >
        <DropdownMenuLabel className="px-2 py-1.5 font-normal">
          <div className="flex flex-col space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground truncate">{user.name}</span>
              {user.role === "admin" ? (
                <span className="rounded-full bg-primary-subtle px-1.5 py-0.5 text-3xs font-extrabold text-primary-text uppercase">
                  Admin
                </span>
              ) : (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-3xs font-medium text-muted-foreground">
                  Learner
                </span>
              )}
            </div>
            <span className="text-2xs text-muted-foreground truncate">
              {displayEmail
                ? displayEmail
                : user.username
                  ? `@ ${user.username}`
                  : user.email}
            </span>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-border" />

        {PROFILE_NAV.map((item) => (
          <DropdownMenuItem
            key={item.href}
            asChild
            className="cursor-pointer rounded-lg px-2.5 py-2 text-sm font-medium text-foreground focus:bg-muted focus:text-foreground"
          >
            <Link href={item.href} className="flex w-full items-center gap-2.5" data-testid={`link-dropdown-${item.href.slice(1)}`}>
              <item.icon size={15} className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          </DropdownMenuItem>
        ))}

        {user.role === "admin" && (
          <DropdownMenuItem
            asChild
            className="cursor-pointer rounded-lg px-2.5 py-2 text-sm font-medium text-foreground focus:bg-muted focus:text-foreground"
          >
            <Link href="/admin" className="flex items-center gap-2.5 w-full">
              <Shield size={15} className="text-muted-foreground shrink-0" />
              <span>Admin Console</span>
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator className="my-1 bg-border" />

        <form action={signOut} className="w-full">
          <button
            type="submit"
            data-testid="button-logout"
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-danger-text hover:bg-danger-subtle"
          >
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
