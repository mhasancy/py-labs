import type { ReactNode } from "react";
import { WordmarkLines } from "@/components/flow/wordmark-lines";

/**
 * The footer's shape: the same columns and wordmark as Home on every page, so
 * the site closes the same way wherever a visitor stops (flow.css, Footer).
 */
export function FooterFrame({ children }: { children: ReactNode }) {
  return (
    <footer className="relative border-t border-border bg-background" data-foot="full" data-testid="site-footer">
      {children}
    </footer>
  );
}

/** The name once more, at the width of the page; the footer's first link says it in words. */
export function FooterWordmark() {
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
