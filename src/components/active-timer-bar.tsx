"use client";

import { useEffect, useState } from "react";
import { Clock, Pause } from "lucide-react";

export type ActiveTimerData = {
  id?: string;
  label: string;
  remainingSeconds?: number;
  elapsedSeconds?: number;
  totalSeconds: number;
  isPaused?: boolean;
  paused?: boolean;
};

type NormalizedActiveTimerData = {
  id?: string;
  label: string;
  remainingSeconds: number;
  totalSeconds: number;
  isPaused: boolean;
};

const TIMER_UPDATE_EVENT = "pylabs_active_timer_update";
const TIMER_CLEAR_EVENT = "pylabs_active_timer_clear";

/**
 * Reports active timer state to the bottom activity bar.
 */
export function updateActiveTimerBar(data: ActiveTimerData) {
  if (typeof window === "undefined") return;
  const remaining = data.remainingSeconds ?? Math.max(0, data.totalSeconds - (data.elapsedSeconds ?? 0));
  const normalized: ActiveTimerData = {
    ...data,
    remainingSeconds: remaining,
    isPaused: data.isPaused ?? data.paused ?? false,
  };
  window.dispatchEvent(new CustomEvent<ActiveTimerData>(TIMER_UPDATE_EVENT, { detail: normalized }));
}

/**
 * Clears an active timer by ID, or clears any active timer if no ID is passed.
 */
export function clearActiveTimerBar(id?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string | undefined>(TIMER_CLEAR_EVENT, { detail: id }));
}

function formatRemaining(secs: number): string {
  const m = Math.floor(Math.max(0, secs) / 60);
  const s = Math.max(0, secs) % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export function ActiveTimerBar() {
  const [timer, setTimer] = useState<NormalizedActiveTimerData | null>(null);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ActiveTimerData>;
      if (customEvent.detail) {
        const remaining = customEvent.detail.remainingSeconds ?? Math.max(0, customEvent.detail.totalSeconds - (customEvent.detail.elapsedSeconds ?? 0));
        if (remaining <= 0) {
          setTimer(null);
        } else {
          setTimer({
            id: customEvent.detail.id,
            label: customEvent.detail.label,
            remainingSeconds: remaining,
            totalSeconds: customEvent.detail.totalSeconds,
            isPaused: customEvent.detail.isPaused ?? customEvent.detail.paused ?? false,
          });
        }
      }
    };

    const handleClear = (e: Event) => {
      const customEvent = e as CustomEvent<string | undefined>;
      setTimer((prev) => (!customEvent.detail || (prev && prev.id === customEvent.detail) ? null : prev));
    };

    window.addEventListener(TIMER_UPDATE_EVENT, handleUpdate);
    window.addEventListener(TIMER_CLEAR_EVENT, handleClear);

    return () => {
      window.removeEventListener(TIMER_UPDATE_EVENT, handleUpdate);
      window.removeEventListener(TIMER_CLEAR_EVENT, handleClear);
    };
  }, []);

  if (!timer || timer.remainingSeconds <= 0 || timer.totalSeconds <= 0) {
    return null;
  }

  const fraction = Math.min(1, Math.max(0, timer.remainingSeconds / timer.totalSeconds));
  const percent = fraction * 100;

  return (
    <div
      data-testid="bottom-activity-timer-bar"
      role="status"
      aria-live="polite"
      aria-label={`${timer.label} countdown: ${formatRemaining(timer.remainingSeconds)} remaining`}
      className="fixed bottom-[max(0.875rem,env(safe-area-inset-bottom,0.875rem))] left-1/2 -translate-x-1/2 z-40 max-w-[92vw] rounded-full border border-border/80 bg-card/95 px-4 py-2 text-xs shadow-2xl backdrop-blur-md flex items-center gap-3 transition-all duration-200 hover:border-primary/50"
    >
      {/* Left side: clock icon + remaining time */}
      <div className="flex items-center gap-1.5 shrink-0 font-medium text-fg">
        <Clock size={14} className={timer.isPaused ? "text-warn animate-pulse" : "text-primary"} />
        <span className="tabular-nums font-semibold tracking-tight">
          {formatRemaining(timer.remainingSeconds)}
        </span>
        {timer.isPaused && (
          <span className="inline-flex items-center gap-1 rounded bg-warn/15 px-1.5 py-0.5 text-[10px] font-semibold text-warn ml-0.5">
            <Pause size={10} /> Paused
          </span>
        )}
      </div>

      {/* Center: progress track and fill */}
      <div className="h-2 w-24 sm:w-36 md:w-48 bg-bg-subtle rounded-full overflow-hidden border border-border/40 relative shrink-0">
        <div
          style={{ width: `${percent}%` }}
          className={`h-full transition-all duration-300 ease-linear rounded-full ${
            timer.isPaused
              ? "bg-warn shadow-[0_0_8px_rgba(245,158,11,0.5)]"
              : "bg-primary shadow-[0_0_8px_rgba(8,145,178,0.5)] dark:shadow-[0_0_8px_rgba(34,211,238,0.5)]"
          }`}
        />
      </div>

      {/* Right side: label */}
      <div className="text-muted-fg truncate max-w-[120px] sm:max-w-[180px] font-normal">
        {timer.label}
      </div>
    </div>
  );
}
