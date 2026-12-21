"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { GUIDE_NAV, isNavActive, MORE_NAV } from "./nav-items";

/**
 * Every practice, reference and class page as one row of links under the
 * header (owner 2026-12-20: every part a learner can use should be visible,
 * not only inside the Explore menu). It scrolls with the page,
 * so no fixed offset changes. Home lists the same parts in its own index, the
 * Playground needs its height for the editor, and admin has its own sidebar.
 * Phones keep the bottom bar and the menu.
 */
const QUICK = [...MORE_NAV, GUIDE_NAV];
const HIDDEN = (pathname: string | null) => pathname === "/" || pathname?.startsWith("/playground") || pathname?.startsWith("/admin") || pathname?.startsWith("/p/");

export function QuickLinks() {
  const pathname = usePathname();
  if (HIDDEN(pathname)) return null;
  return (
    <nav aria-label="Practice and reference pages" className="quick-links hidden border-b border-border-subtle bg-background md:block" data-testid="quick-links">
      <ul className="shell-container flex items-center gap-1 overflow-x-auto py-1">
        {QUICK.map((item) => {
          const active = isNavActive(pathname, item);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                data-testid={`quick-${item.testId}`}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm transition-colors duration-(--motion-quick) ease-crisp",
                  active ? "bg-muted font-semibold text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <NavIcon name={item.icon} size={14} className="shrink-0" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
