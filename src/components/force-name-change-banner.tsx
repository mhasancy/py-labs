"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, X } from "lucide-react";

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
      className="fixed bottom-16 right-4 sm:right-6 z-40 max-w-sm rounded-2xl border border-warning-border bg-card p-3 text-xs text-foreground shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-4 transition-all"
      data-testid="force-name-change-banner"
    >
      <div className="flex items-start gap-2.5">
        <div className="relative mt-0.5 flex shrink-0 items-center justify-center">
          <span className="absolute inline-flex h-5 w-5 animate-ping rounded-full bg-warning opacity-60"></span>
          <div className="relative rounded-full bg-warning p-1 text-warning-foreground shadow-xs">
            <AlertTriangle size={14} />
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-warning-text uppercase tracking-wider text-3xs">
              Action Required
            </span>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="rounded p-0.5 text-muted-foreground hover:text-foreground transition-colors"
              title="Dismiss for now"
              aria-label="Dismiss notice"
            >
              <X size={13} />
            </button>
          </div>

          <p className="text-2xs leading-relaxed text-muted-foreground">
            Please update your profile to your real <strong>First &amp; Last Name</strong>
            {currentName ? ` (currently "${currentName}")` : ""} to avoid penalties.
          </p>

          <div className="pt-1">
            <Link
              href="/account#profile"
              className="inline-flex items-center gap-1 rounded-lg bg-warning hover:bg-warning px-2.5 py-1 text-2xs font-semibold text-warning-foreground shadow-xs transition-colors"
              data-testid="link-update-name"
            >
              <span>Update Profile</span>
              <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
