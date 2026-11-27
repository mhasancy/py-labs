"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/app/actions/sign-out";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { ADMIN_NAV, MORE_NAV, PROFILE_EXTRA_NAV, PROFILE_NAV, isNavActive, type NavItem } from "./nav-items";
import { useAnyNavActive } from "./nav-link";

const MENU_CONTENT = "w-64 rounded-xl border border-border bg-popover p-1.5 shadow-card z-50";
const MENU_ITEM =
  "cursor-pointer rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors duration-(--motion-quick) ease-crisp focus:bg-muted focus:text-foreground";

function MenuLink({ item, pathname, withDescription = false }: { item: NavItem; pathname: string | null; withDescription?: boolean }) {
  const active = isNavActive(pathname, item);
  return (
    <DropdownMenuItem asChild className={MENU_ITEM}>
      <Link href={item.href} aria-current={active ? "page" : undefined} data-testid={item.testId} className="flex w-full items-start gap-2.5">
        <NavIcon name={item.icon} className={cn("mt-0.5 shrink-0", active ? "text-primary-text" : "text-muted-foreground")} />
        <span className="min-w-0 flex-1">
          <span className={cn("block", active ? "font-semibold" : "font-medium")}>{item.label}</span>
          {withDescription && item.description ? (
            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{item.description}</span>
          ) : null}
        </span>
      </Link>
    </DropdownMenuItem>
  );
}

const TRIGGER =
  "shell-link inline-flex h-9 cursor-pointer select-none items-center gap-1 rounded-md px-2.5 text-sm font-medium outline-hidden transition-colors duration-(--motion-quick) ease-crisp";

/** The header's "More" menu: Reference, Cheat sheets, Review, Flashcards. */
export function MoreMenu() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const active = useAnyNavActive(MORE_NAV);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(TRIGGER, active || open ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
        data-active={active ? "true" : undefined}
        data-testid="button-more-menu"
      >
        More
        <ChevronDown size={13} aria-hidden="true" className={cn("transition-transform duration-(--motion-quick) ease-crisp", open && "rotate-180")} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={8} className={MENU_CONTENT}>
        {MORE_NAV.map((item) => (
          <MenuLink key={item.href} item={item} pathname={pathname} withDescription />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type ProfileMenuUser = { name: string; role: string; handle: string };

/** The profile menu: Dashboard, XP, Certificates, Account, Files, then the extras and Sign out. */
export function ProfileMenu({ user }: { user: ProfileMenuUser }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const firstName = user.name.trim().split(/\s+/)[0] || "Learner";
  const initial = firstName[0]?.toUpperCase() ?? "L";
  const isAdmin = user.role === "admin";
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex h-9 cursor-pointer select-none items-center gap-1.5 rounded-full border border-border bg-card py-1 pl-1 pr-2 text-sm font-medium text-foreground outline-hidden transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted",
          open && "border-primary-border",
        )}
        data-testid="link-account"
        aria-label={`Account menu for ${initial} ${user.name}`}
      >
        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {initial}
        </span>
        {/* The space keeps axe's visible text ("A Name") inside the label. */}
        {" "}
        <span className="hidden max-w-24 truncate xl:inline">{firstName}</span>
        <ChevronDown size={13} aria-hidden="true" className={cn("text-muted-foreground transition-transform duration-(--motion-quick) ease-crisp", open && "rotate-180")} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className={MENU_CONTENT}>
        <DropdownMenuLabel className="px-2.5 py-2 font-normal">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">{isAdmin ? "Admin" : "Learner"}</span>
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{user.handle}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-border" />
        {PROFILE_NAV.map((item) => (
          <MenuLink key={item.href} item={item} pathname={pathname} />
        ))}
        <DropdownMenuSeparator className="my-1 bg-border" />
        {PROFILE_EXTRA_NAV.map((item) => (
          <MenuLink key={item.href} item={item} pathname={pathname} />
        ))}
        {isAdmin ? <MenuLink item={ADMIN_NAV} pathname={pathname} /> : null}
        <DropdownMenuSeparator className="my-1 bg-border" />
        {/* A menu item, not a bare button: the menu keeps Tab out of its
            content, so only items are reachable from the keyboard (R7).
            onSelect keeps the menu, and so this form, mounted until the
            submit lands; the sign-out redirect then replaces the page. */}
        <form action={signOut}>
          <DropdownMenuItem asChild variant="destructive" onSelect={(event) => event.preventDefault()}>
            <button
              type="submit"
              data-testid="button-logout"
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-danger-text transition-colors duration-(--motion-quick) ease-crisp hover:bg-danger-subtle"
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
