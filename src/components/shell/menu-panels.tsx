"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import type { Opening } from "@/components/on-intent";
import { LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/app/actions/sign-out";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { ADMIN_NAV, EXPLORE_GROUPS, GUIDE_NAV, MORE_NAV, PROFILE_EXTRA_NAV, PROFILE_NAV, isNavActive, type NavItem } from "./nav-items";
import { useAnyNavActive } from "./nav-link";
import { MoreTrigger, ProfileTrigger, type ProfileMenuUser } from "./menu-triggers";

const MENU_CONTENT = "w-72 rounded-lg border border-border bg-popover p-1.5 shadow-card z-(--layer-overlay)";
const MENU_ITEM =
  "cursor-pointer rounded-md px-2.5 py-2 text-sm text-foreground transition-colors duration-(--motion-quick) ease-crisp focus:bg-muted focus:text-foreground";

/**
 * A menu opened by Enter or Space before it had loaded focuses its first item,
 * as a loaded one does when opened by key (Radix only knows about key presses
 * it saw itself). Runs once, after Radix has focused the content.
 */
function useKeyboardEntry(openedByKeyboard: boolean) {
  const done = useRef(!openedByKeyboard);
  return (content: HTMLDivElement | null) => {
    if (!content || done.current) return;
    done.current = true;
    requestAnimationFrame(() => content.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
  };
}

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

/**
 * The guide's place in the desktop Practice and reference menu (owner's yes, 2026-12-12). Its
 * own test id, because the footer's Guide link uses GUIDE_NAV's.
 */
const MORE_GUIDE: NavItem = { ...GUIDE_NAV, description: "How to use every PyLabs feature, step by step", testId: "link-more-guide" };

const VERIFY_NAV: NavItem = {
  href: "/certificate/verify",
  label: "Verify a certificate",
  icon: "certificate",
  description: "Check a certificate someone shared",
  match: ["/certificate/verify"],
  testId: "link-more-verify",
};

/**
 * The header's "Practice and reference" menu (gate G5, renamed from
 * "Explore" 2026-12-20): Practise in one column, Look things up and Classes
 * and rankings stacked in the other, then a strip with the Guide (and the
 * date of its latest change) and certificate verification.
 */
export function MoreMenu({ latestUpdate, defaultOpen = false, openedByKeyboard = false }: { latestUpdate?: string } & Opening) {
  const [open, setOpen] = useState(defaultOpen);
  const pathname = usePathname();
  const active = useAnyNavActive([...MORE_NAV, GUIDE_NAV]);
  const entry = useKeyboardEntry(openedByKeyboard);
  const guide = latestUpdate ? { ...MORE_GUIDE, description: `How everything works. What's new, ${latestUpdate}` } : MORE_GUIDE;
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <MoreTrigger active={active} open={open} />
      </DropdownMenuTrigger>
      <DropdownMenuContent ref={entry} align="start" sideOffset={8} className={cn(MENU_CONTENT, "w-136 max-w-[calc(100vw-2rem)]")}>
        {/* Practise fills the first column; the two shorter groups stack in the second. */}
        <div className="grid gap-x-2 sm:grid-cols-2">
          {EXPLORE_GROUPS.map((group, index) => (
            <DropdownMenuGroup key={group.title} className={index === 0 ? "sm:row-span-2" : undefined}>
              <DropdownMenuLabel className="px-2.5 pt-2 pb-1 text-xs font-semibold text-muted-foreground">{group.title}</DropdownMenuLabel>
              {group.items.map((item) => (
                <MenuLink key={item.href} item={item} pathname={pathname} withDescription />
              ))}
            </DropdownMenuGroup>
          ))}
        </div>
        <DropdownMenuSeparator className="my-1 bg-border" />
        <div className="grid gap-x-2 sm:grid-cols-2">
          <MenuLink item={guide} pathname={pathname} withDescription />
          <MenuLink item={VERIFY_NAV} pathname={pathname} withDescription />
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The profile menu: Dashboard, XP, Certificates, Account, Files, then the extras and Sign out. */
export function ProfileMenu({ user, defaultOpen = false, openedByKeyboard = false }: { user: ProfileMenuUser } & Opening) {
  const [open, setOpen] = useState(defaultOpen);
  const pathname = usePathname();
  const isAdmin = user.role === "admin";
  const entry = useKeyboardEntry(openedByKeyboard);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <ProfileTrigger user={user} open={open} />
      </DropdownMenuTrigger>
      <DropdownMenuContent ref={entry} align="end" sideOffset={8} className={MENU_CONTENT}>
        <DropdownMenuLabel className="px-2.5 py-2 font-normal">
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{user.name}</span>
            <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{isAdmin ? "Admin" : "Learner"}</span>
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
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-danger-text transition-colors duration-(--motion-quick) ease-crisp hover:bg-danger-subtle"
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
