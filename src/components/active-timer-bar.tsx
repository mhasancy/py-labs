"use client";

import { useEffect, useState } from "react";
import { Pause } from "lucide-react";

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

function formatCompactRemaining(secs: number): string {
  const m = Math.floor(Math.max(0, secs) / 60);
  const s = Math.max(0, secs) % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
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

  // Fraction remaining: starts at 1, goes down towards 0 as time runs down
  const fractionRemaining = Math.min(1, Math.max(0, timer.remainingSeconds / timer.totalSeconds));

  const formattedTime = formatRemaining(timer.remainingSeconds);
  const compactTime = formatCompactRemaining(timer.remainingSeconds);

  return (
    <div
      data-testid="bottom-activity-timer-bar"
      role="status"
      aria-live="polite"
      aria-label={`${timer.label} countdown: ${formattedTime} remaining`}
      style={{ zoom: "calc(1 / var(--font-scale, 1))" }}
      className="group fixed left-[max(1rem,env(safe-area-inset-left,1rem))] bottom-[max(3.85rem,calc(env(safe-area-inset-bottom,1rem)+2.85rem))] z-50 flex items-center"
    >
      {/* Squircle / Smooth Rounded Rectangle Container */}
      <div
        className="relative flex h-11 w-13 items-center justify-center rounded-xl border border-border bg-card shadow-2xl hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer select-none"
      >
        {/* SVG Progress Border Trace: wraps smoothly around squircle */}
        <svg
          viewBox="0 0 52 44"
          aria-hidden="true"
          className="absolute inset-0 size-full pointer-events-none"
        >
          {/* Background track - crisp high-contrast track */}
          <rect
            x="2.5"
            y="2.5"
            width="47"
            height="39"
            rx="10"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-border"
          />
          {/* Reducing outline progress along edge - vivid glowing progress */}
          <rect
            x="2.5"
            y="2.5"
            width="47"
            height="39"
            rx="10"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            className={timer.isPaused ? "text-warning-text" : "text-primary-text"}
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={100 * (1 - fractionRemaining)}
            style={{ transition: "stroke-dashoffset 300ms linear, stroke 200ms ease" }}
            data-testid="active-timer-progress"
          />
        </svg>

        {/* Center Content: live digital time inside squircle */}
        <span
          className={`relative z-10 font-mono font-extrabold tracking-tight text-xs sm:text-code leading-none tabular-nums ${
            timer.isPaused ? "text-warning-text animate-pulse" : "text-foreground"
          }`}
        >
          {compactTime}
        </span>
      </div>

      {/* Floating Hover Details Pill */}
      <div
        className="pointer-events-none absolute left-full ml-2.5 whitespace-nowrap rounded-xl border border-border bg-card px-3 py-1.5 text-xs shadow-xl backdrop-blur-md opacity-0 group-hover:opacity-100 -translate-x-2 group-hover:translate-x-0 transition-all duration-200 flex items-center gap-2 z-50"
      >
        <span className="font-semibold tabular-nums text-foreground">
          {formattedTime}
        </span>
        <span className="text-muted-foreground truncate max-w-[160px] font-normal border-l border-border-subtle pl-2">
          {timer.label}
        </span>
        {timer.isPaused && (
          <span className="inline-flex items-center gap-0.5 rounded bg-warning-subtle px-1.5 py-0.5 text-3xs font-semibold text-warning-text">
            <Pause size={10} className="mr-0.5" /> Paused
          </span>
        )}
      </div>
    </div>
  );
}
