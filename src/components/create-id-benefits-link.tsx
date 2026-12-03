"use client";

import type { MouseEvent } from "react";
import { Gift } from "lucide-react";
import { ButtonLink } from "@/components/ui";

/**
 * Reveals the home-page benefits panel without leaving an in-page hash in the
 * address bar. The href remains as a no-JavaScript fallback and for assistive
 * technology; the enhanced click scrolls, focuses the destination and restores
 * the clean home URL immediately.
 */
export function CreateIdBenefitsLink() {
  const revealBenefits = (event: MouseEvent<HTMLAnchorElement>) => {
    const section = document.getElementById("why-sign-up");
    if (!section || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    section.scrollIntoView({
      behavior: reducedMotion || document.documentElement.dataset.motion === "off" ? "instant" : "smooth",
      block: "start",
    });
    section.focus({ preventScroll: true });
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
  };

  return (
    <ButtonLink
      href="#why-sign-up"
      size="lg"
      variant="outline"
      className="press min-h-11 rounded-full border-border bg-background text-foreground hover:bg-muted"
      onClick={revealBenefits}
      aria-controls="why-sign-up"
      data-testid="button-create-id"
    >
      <Gift size={16} aria-hidden="true" /> See ID benefits
    </ButtonLink>
  );
}
