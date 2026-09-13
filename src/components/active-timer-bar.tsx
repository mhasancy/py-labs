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
  const [isHovered, setIsHovered] = useState(false);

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
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="fixed bottom-0 left-0 right-0 z-40 group cursor-pointer transition-all duration-200"
      aria-label={`${timer.label} countdown`}
    >
      {/* Hover tooltip */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border border-border/80 bg-card/95 px-3 py-1.5 text-xs font-medium shadow-xl backdrop-blur-md transition-all duration-200 flex items-center gap-2 ${
          isHovered ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-2 pointer-events-none"
        }`}
      >
        <Clock size={13} className={timer.isPaused ? "text-warn" : "text-primary"} />
        <span className="font-semibold text-fg">
          {formatRemaining(timer.remainingSeconds)} remaining
        </span>
        <span className="text-muted-fg font-normal">•</span>
        <span className="text-muted-fg">{timer.label}</span>
        {timer.isPaused && (
          <span className="inline-flex items-center gap-1 rounded bg-warn/15 px-1.5 py-0.5 text-[10px] font-semibold text-warn">
            <Pause size={10} /> Paused
          </span>
        )}
      </div>

      {/* Track and fill running in reverse (counts down) */}
      <div className="h-1.5 group-hover:h-3.5 transition-all duration-200 bg-bg-subtle/80 dark:bg-bg-subtle/60 border-t border-border/30 overflow-hidden relative">
        <div
          style={{ width: `${percent}%` }}
          className={`h-full transition-all duration-300 ease-linear ${
            timer.isPaused
              ? "bg-warn shadow-[0_0_8px_rgba(245,158,11,0.5)]"
              : "bg-primary shadow-[0_0_8px_rgba(8,145,178,0.5)] dark:shadow-[0_0_8px_rgba(34,211,238,0.5)]"
          }`}
        />
      </div>
    </div>
  );
}
