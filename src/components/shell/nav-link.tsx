"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { isNavActive, type NavItem } from "./nav-items";

/**
 * A top-level header link. The current section is marked with
 * `aria-current="page"` and the pointer (`shell-link` in globals.css), which
 * slides in on hover and lands at once when motion is paused.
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
        "shell-link inline-flex h-9 items-center text-sm transition-colors duration-(--motion-quick) ease-crisp",
        active ? "font-semibold text-foreground" : "font-medium text-muted-foreground hover:text-foreground",
      )}
    >
      {item.label}
    </Link>
  );
}

/** A row in the mobile menu. The current page carries the pointer. */
export function DrawerLink({ item, size = "md" }: { item: NavItem; size?: "md" | "lg" }) {
  const pathname = usePathname();
  const active = isNavActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-testid={`drawer-${item.testId}`}
      className={cn(
        "flex items-center gap-3 transition-colors duration-(--motion-quick) ease-crisp",
        size === "lg" ? "min-h-12 text-2xl font-bold tracking-tight" : "min-h-11 text-base font-medium",
        active ? "text-primary-text" : "text-foreground hover:text-primary-text",
      )}
    >
      {active ? <span className="pointer" aria-hidden="true" /> : size === "md" ? <NavIcon name={item.icon} className="shrink-0 text-muted-foreground" /> : null}
      {item.label}
    </Link>
  );
}

/** Whether any of `items` holds the current page (marks the "More" trigger). */
export function useAnyNavActive(items: readonly Pick<NavItem, "match">[]): boolean {
  const pathname = usePathname();
  return items.some((item) => isNavActive(pathname, item));
}
