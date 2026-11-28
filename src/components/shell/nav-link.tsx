"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { isNavActive, type NavItem } from "./nav-items";

/**
 * A top-level header link. The current section is marked with
 * `aria-current="page"` and a drawn underline (`shell-link` in globals.css);
 * the underline draws in on hover and lands at once when motion is paused.
 * Takes the plain item, never a component, so the server header can pass it.
 */
export function NavLink({ item }: { item: Pick<NavItem, "href" | "label" | "match" | "testId"> }) {
  const pathname = usePathname();
  const active = isNavActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-testid={item.testId}
      className={cn(
        "shell-link inline-flex h-9 items-center rounded-md px-2.5 text-sm font-medium transition-colors duration-(--motion-quick) ease-crisp",
        active ? "bg-primary-subtle text-primary-text" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {item.label}
    </Link>
  );
}

/** A row in the mobile menu, with an icon and the same current-page marking. */
export function DrawerLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const active = isNavActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-testid={`drawer-${item.testId}`}
      className={cn(
        "flex min-h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-(--motion-quick) ease-crisp hover:bg-muted",
        active ? "bg-primary-subtle font-semibold text-primary-text" : "font-medium text-foreground",
      )}
    >
      <NavIcon name={item.icon} className={active ? "shrink-0" : "shrink-0 text-muted-foreground"} />
      {item.label}
    </Link>
  );
}

/** Whether any of `items` holds the current page (marks the "More" trigger). */
export function useAnyNavActive(items: readonly Pick<NavItem, "match">[]): boolean {
  const pathname = usePathname();
  return items.some((item) => isNavActive(pathname, item));
}
