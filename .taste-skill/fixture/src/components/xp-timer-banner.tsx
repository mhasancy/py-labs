"use client";

import Link from "next/link";
import { Layers, Smartphone, ArrowRight } from "lucide-react";
import type { TimerPauseReason } from "@/lib/timer/coordinator";

export function XpTimerBanner({
  isPaused,
  reason,
}: {
  isPaused: boolean;
  reason: TimerPauseReason;
}) {
  if (!isPaused || (reason !== "multi_tab" && reason !== "multi_device")) {
    return null;
  }

  return (
    <div
      role="alert"
      className="my-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-600 dark:text-amber-400 animate-in fade-in slide-in-from-top-2 duration-200"
      data-testid="xp-timer-warning"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        {reason === "multi_tab" ? (
          <Layers size={18} className="shrink-0 text-amber-500 mt-0.5 sm:mt-0" />
        ) : (
          <Smartphone size={18} className="shrink-0 text-amber-500 mt-0.5 sm:mt-0" />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {reason === "multi_tab"
              ? "Multiple tabs detected — Learning timer stopped"
              : "Multiple devices detected — Learning timer stopped"}
          </p>
          <p className="mt-0.5 text-xs text-amber-600/90 dark:text-amber-400/90">
            {reason === "multi_tab"
              ? "To ensure active engagement, XP timers pause when multiple tabs of PyLabs are open. Close other tabs to resume earning XP."
              : "Your account is logged into 2 or more devices simultaneously. To ensure fair XP earning, study timers pause until extra sessions are closed."}
          </p>
        </div>
      </div>

      {reason === "multi_device" && (
        <Link
          href="/dashboard#sessions"
          className="inline-flex items-center gap-1.5 shrink-0 self-start sm:self-center rounded-lg border border-amber-500/40 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/30 transition-colors"
          data-testid="link-manage-sessions"
        >
          <span>Manage sessions</span>
          <ArrowRight size={13} />
        </Link>
      )}
    </div>
  );
}
