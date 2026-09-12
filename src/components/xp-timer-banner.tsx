"use client";

import { Layers, Smartphone } from "lucide-react";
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
      className="my-3 flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-600 dark:text-amber-400 animate-in fade-in slide-in-from-top-2 duration-200"
      data-testid="xp-timer-warning"
    >
      {reason === "multi_tab" ? (
        <Layers size={18} className="shrink-0 text-amber-500" />
      ) : (
        <Smartphone size={18} className="shrink-0 text-amber-500" />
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
            : "This account is active on multiple devices simultaneously. Close sessions on other devices to resume earning XP."}
        </p>
      </div>
    </div>
  );
}
