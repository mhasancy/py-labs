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
      className="fixed bottom-16 right-4 sm:right-6 z-40 max-w-sm rounded-2xl border border-amber-500/50 bg-card/95 p-3 text-xs text-fg shadow-2xl backdrop-blur-xl animate-in slide-in-from-bottom-4 transition-all"
      data-testid="force-name-change-banner"
    >
      <div className="flex items-start gap-2.5">
        <div className="relative mt-0.5 flex shrink-0 items-center justify-center">
          <span className="absolute inline-flex h-5 w-5 animate-ping rounded-full bg-amber-400 opacity-60"></span>
          <div className="relative rounded-full bg-amber-500 p-1 text-white shadow-xs">
            <AlertTriangle size={14} />
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider text-[10px]">
              Action Required
            </span>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="rounded p-0.5 text-muted-fg hover:text-fg transition-colors"
              title="Dismiss for now"
              aria-label="Dismiss notice"
            >
              <X size={13} />
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-muted-fg">
            Please update your profile to your real <strong>First &amp; Last Name</strong>
            {currentName ? ` (currently "${currentName}")` : ""} to avoid penalties.
          </p>

          <div className="pt-1">
            <Link
              href="/account#profile"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition-colors"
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
