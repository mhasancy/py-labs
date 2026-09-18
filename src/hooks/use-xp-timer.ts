"use client";

import { useEffect, useRef, useState } from "react";
import { getTimerCoordinator, type TimerPauseReason } from "@/lib/timer/coordinator";
import { checkTimerSession } from "@/app/actions/timer";
import { updateActiveTimerBar, clearActiveTimerBar } from "@/components/active-timer-bar";

type UseXpTimerProps = {
  feature: "lesson" | "cheatsheet" | "docs";
  requiredSeconds: number;
  initialSeconds?: number;
  onComplete?: (activeSeconds: number) => void;
  resetOnReload?: boolean;
  enabled?: boolean;
};

export function useXpTimer({
  feature,
  requiredSeconds: rawRequiredSeconds,
  initialSeconds = 0,
  onComplete,
  resetOnReload = false,
  enabled = true,
}: UseXpTimerProps) {
  // Cap at 3 minutes (180s) max for development
  const requiredSeconds = Math.min(rawRequiredSeconds, 180);
  const [activeSeconds, setActiveSeconds] = useState(resetOnReload ? 0 : initialSeconds);
  const [isPaused, setIsPaused] = useState(false);
  const [pauseReason, setPauseReason] = useState<TimerPauseReason>("none");
  const onCompleteCalled = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const timerId = `${feature}_timer`;
    if (!enabled) {
      clearActiveTimerBar(timerId);
      return;
    }
    if (activeSeconds < requiredSeconds) {
      const remainingSeconds = Math.max(0, requiredSeconds - activeSeconds);
      const label =
        feature === "lesson"
          ? "Lesson active study"
          : feature === "cheatsheet"
            ? "Cheat sheet study"
            : "Documentation study";
      updateActiveTimerBar({
        id: timerId,
        label,
        remainingSeconds,
        totalSeconds: requiredSeconds,
        isPaused,
      });
    } else {
      clearActiveTimerBar(timerId);
    }
  }, [feature, activeSeconds, requiredSeconds, isPaused, enabled]);

  useEffect(() => {
    const timerId = `${feature}_timer`;
    return () => {
      clearActiveTimerBar(timerId);
    };
  }, [feature]);

  useEffect(() => {
    if (!enabled) return;
    const coordinator = getTimerCoordinator();

    // Check multi-device session on mount and periodically every 30s
    const checkSessions = async () => {
      try {
        const result = await checkTimerSession();
        if (!result.eligible && result.reason === "multi_device") {
          coordinator.setMultiDeviceViolation(true);
        } else {
          coordinator.setMultiDeviceViolation(false);
        }
      } catch {
        // Network failure; keep existing state
      }
    };

    void checkSessions();
    const sessionInterval = window.setInterval(() => {
      void checkSessions();
    }, 30_000);

    const unsubscribe = coordinator.subscribe((status) => {
      setIsPaused(status.isPaused);
      setPauseReason(status.reason);
    });

    const timer = window.setInterval(() => {
      const status = coordinator.getStatus();
      if (!status.isPaused) {
        setActiveSeconds((prev) => {
          // Hold at the target: the study requirement is met, the completion
          // callback has fired, and further ticks would only grow the display.
          if (prev >= requiredSeconds) return prev;
          const next = prev + 1;
          if (next >= requiredSeconds && !onCompleteCalled.current) {
            onCompleteCalled.current = true;
            // Defer the completion callback so it does not trigger a Server Action
            // or router state transition synchronously from inside the updater function
            queueMicrotask(() => {
              onCompleteRef.current?.(next);
            });
          }
          return next;
        });
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(sessionInterval);
      unsubscribe();
    };
  }, [enabled, requiredSeconds]);

  const progressPercent = Math.min(100, Math.round((activeSeconds / requiredSeconds) * 100));
  const isCompleted = activeSeconds >= requiredSeconds;

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins}:${String(remainder).padStart(2, "0")}`;
  };

  return {
    activeSeconds,
    requiredSeconds,
    progressPercent,
    isCompleted,
    isPaused,
    pauseReason,
    formattedActive: formatTime(activeSeconds),
    formattedRequired: formatTime(requiredSeconds),
  };
}
