"use client";

import type { MouseEvent } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";

/**
 * Next.js preserves scroll on a same-route navigation. On the home page that
 * meant the logo appeared inert after the benefits CTA had scrolled down the
 * page. Keep normal client navigation everywhere else, but make a home-to-home
 * click a real, accessible return to the top and leave the canonical `/` URL.
 */
export function HomeLogoLink() {
  const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      window.location.pathname !== "/" ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.history.replaceState(window.history.state, "", "/");
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  };

  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2 text-primary-text"
      onClick={goHome}
      aria-label="PyLabs home, return to top"
      data-testid="link-home-logo"
    >
      <Logo size={26} />
      <span className="hidden font-mono text-base font-bold text-foreground sm:inline">
        <span className="text-primary-text">&gt;</span> pylabs
      </span>
    </Link>
  );
}
