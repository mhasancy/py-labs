"use client";

import type { MouseEvent } from "react";
import { Sparkles } from "lucide-react";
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
    if (!section) return;

    event.preventDefault();
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    section.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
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
      className="border-primary-border bg-primary-subtle text-primary-text hover:bg-primary-subtle"
      onClick={revealBenefits}
      aria-controls="why-sign-up"
      data-testid="button-create-id"
    >
      <Sparkles size={16} /> See ID benefits
    </ButtonLink>
  );
}
