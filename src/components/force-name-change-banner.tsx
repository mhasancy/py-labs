"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ButtonLink } from "@/components/ui";

export function ForceNameChangeBanner({
  forceRequired,
  currentName,
}: {
  forceRequired: boolean;
  currentName: string;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (!forceRequired || dismissed) {
    return null;
  }

  return (
    <div
      role="alert"
      className="fixed right-4 bottom-16 z-40 max-w-sm rounded-lg border border-warning-border bg-popover py-3 pr-2 pl-4 shadow-card sm:right-6"
      data-testid="force-name-change-banner"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2 py-1">
          <p className="text-base font-bold text-warning-text">Use your real name</p>
          <p className="text-base leading-relaxed text-muted-foreground">
            Please update your profile to your real <strong className="text-foreground">First &amp; Last Name</strong>
            {currentName ? ` (currently "${currentName}")` : ""} to avoid penalties.
          </p>
          <ButtonLink href="/account#profile" size="sm" variant="warn" data-testid="link-update-name">
            Update profile
          </ButtonLink>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="press flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          title="Dismiss for now"
          aria-label="Dismiss notice"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
