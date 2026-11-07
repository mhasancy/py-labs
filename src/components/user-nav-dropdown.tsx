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
import {
  UserRound,
  LayoutDashboard,
  HardDrive,
  Bookmark,
  Trophy,
  Award,
  Shield,
  LogOut,
  ChevronDown,
  Zap,
} from "lucide-react";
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

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "0ms" }}
        >
          <Link href="/dashboard" className="flex items-center gap-2.5 w-full">
            <LayoutDashboard size={15} className="text-muted-foreground shrink-0" />
            <span>Dashboard</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "20ms" }}
        >
          <Link href="/xp" className="flex items-center gap-2.5 w-full" data-testid="link-dropdown-xp">
            <Zap size={15} className="text-muted-foreground shrink-0" />
            <span>XP and level</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "35ms" }}
        >
          <Link href="/account" className="flex items-center gap-2.5 w-full">
            <UserRound size={15} className="text-muted-foreground shrink-0" />
            <span>Account & Profile</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "50ms" }}
        >
          <Link href="/bookmarks" className="flex items-center gap-2.5 w-full" data-testid="link-dropdown-bookmarks">
            <Bookmark size={15} className="text-muted-foreground shrink-0" />
            <span>Bookmarks</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "70ms" }}
        >
          <Link href="/files" className="flex items-center gap-2.5 w-full">
            <HardDrive size={15} className="text-muted-foreground shrink-0" />
            <span>My Drive</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "105ms" }}
        >
          <Link href="/achievements" className="flex items-center gap-2.5 w-full">
            <Trophy size={15} className="text-muted-foreground shrink-0" />
            <span>Achievements</span>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem
          asChild
          className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
          style={{ animationDelay: "130ms" }}
        >
          <Link href="/certificate" className="flex items-center gap-2.5 w-full" data-testid="link-dropdown-certificate">
            <Award size={15} className="text-muted-foreground shrink-0" />
            <span>Certificates</span>
          </Link>
        </DropdownMenuItem>

        {user.role === "admin" && (
          <DropdownMenuItem
            asChild
            className="animate-dropdown-item cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-foreground focus:bg-accent focus:text-foreground transition-colors"
            style={{ animationDelay: "155ms" }}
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
            className="animate-dropdown-item flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-danger-text hover:bg-danger-subtle transition-colors cursor-pointer"
            style={{ animationDelay: user.role === "admin" ? "175ms" : "140ms" }}
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
