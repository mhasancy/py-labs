"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { WordmarkLines } from "@/components/flow/wordmark-lines";
import { closesInFull } from "@/lib/flow";

/**
 * The footer's shape: in columns under the pages that introduce the site, one
 * line of the same links under the pages people work on, where a screen and a
 * half of footer is a screen and a half nobody asked for (flow.css, Footer).
 */
export function FooterFrame({ children }: { children: ReactNode }) {
  return (
    <footer
      className="relative border-t border-border bg-background"
      data-foot={closesInFull(usePathname()) ? "full" : "compact"}
      data-testid="site-footer"
    >
      {children}
    </footer>
  );
}

/** The name once more, at the width of the page; the footer's first link says it in words. */
export function FooterWordmark() {
  if (!closesInFull(usePathname())) return null;
  return (
    <div className="shell-container" aria-hidden="true">
      <p className="wordmark">
        <span className="wordmark-rest">PyLabs</span>
        <span className="wordmark-ink">PyLabs</span>
        <WordmarkLines text="PyLabs" />
      </p>
    </div>
  );
}
