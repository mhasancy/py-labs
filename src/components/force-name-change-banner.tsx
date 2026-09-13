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
      className="sticky top-0 z-50 flex items-center justify-between gap-3 border-b border-warn/40 bg-warn/15 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 backdrop-blur-md transition-all animate-in slide-in-from-top-2"
      data-testid="force-name-change-banner"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="rounded-full bg-warn/20 p-1 text-warn shrink-0">
          <AlertTriangle size={15} />
        </div>
        <div className="min-w-0 flex-1">
          <span className="font-semibold text-fg">Action Required: </span>
          <span>
            You must update your profile to your real <strong>First and Last Name</strong>{currentName ? ` (currently "${currentName}")` : ""}. Otherwise, you will receive ongoing XP deductions.
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Link
          href="/account#profile"
          className="inline-flex items-center gap-1 rounded-lg bg-warn px-2.5 py-1 text-xs font-semibold text-warn-fg shadow-xs hover:bg-warn/90 transition-colors"
          data-testid="link-update-name"
        >
          <span>Update Name</span>
          <ArrowRight size={12} />
        </Link>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-md p-1 text-muted-fg hover:text-fg transition-colors"
          title="Dismiss notice for now"
          aria-label="Dismiss notice"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
