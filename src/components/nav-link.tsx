"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** True when `pathname` is `href` or one of its sub-pages. `/course/<id>` counts as Courses. */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/courses" && pathname.startsWith("/course/")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Primary navigation link that marks the current section with aria-current. */
export function NavLink({ href, children, testId }: { href: string; children: ReactNode; testId?: string }) {
  const pathname = usePathname() ?? "";
  const active = isActivePath(pathname, href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      data-testid={testId}
      className="shell-nav-link inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-primary-subtle aria-[current=page]:text-primary-text"
    >
      {children}
    </Link>
  );
}
