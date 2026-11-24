"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isActive, type NavTarget } from "./nav-items";

/**
 * A header link that marks the current section with `aria-current="page"` and
 * an underline that draws on hover (Run it nav). It receives a plain
 * NavTarget: icons are components and cannot cross to the client. The underline is decoration;
 * the current section also reads as current to assistive technology.
 */
export function NavLink({ item, children, className, testId }: { item: NavTarget; children?: ReactNode; className?: string; testId?: string }) {
  const pathname = usePathname() ?? "";
  const current = isActive(item, pathname);
  return (
    <Link
      href={item.href}
      aria-current={current ? "page" : undefined}
      data-testid={testId}
      className={`nav-underline relative inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-medium transition-colors duration-(--motion-quick) ${
        current ? "text-foreground" : "text-muted-foreground hover:text-foreground"
      } ${className ?? ""}`.trim()}
    >
      {children ?? item.label}
    </Link>
  );
}
