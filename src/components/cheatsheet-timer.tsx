"use client";

import { useState } from "react";
import { Clock, Sparkles } from "lucide-react";
import { useXpTimer } from "@/hooks/use-xp-timer";
import { submitTimerCompletion } from "@/app/actions/timer";
import { XpTimerBanner } from "@/components/xp-timer-banner";
import { Badge, Progress } from "@/components/ui";
import { emitXpToast } from "@/components/xp-toast";
import { XP_VALUES } from "@/lib/xp/contracts";
import { studyTimeLabel, timerRequiredSeconds } from "@/lib/xp/study-time";

const REQUIRED_SECONDS = timerRequiredSeconds("cheatsheet");

type CheatSheetTimerProps = {
  signedIn: boolean;
};

export function CheatSheetTimer({ signedIn }: CheatSheetTimerProps) {
  const [xpNotice, setXpNotice] = useState<number | null>(null);

  const {
    formattedActive,
    formattedRequired,
    progressPercent,
    isCompleted,
    isPaused,
    pauseReason,
  } = useXpTimer({
    feature: "cheatsheet",
    requiredSeconds: REQUIRED_SECONDS,
    resetOnReload: true,
    enabled: signedIn,
    onComplete: async (secs) => {
      if (!signedIn) return;
      try {
        const result = await submitTimerCompletion("cheatsheet", secs);
        if (result.ok && result.xpAwarded > 0) {
          setXpNotice(result.xpAwarded);
          emitXpToast(result.xpAwarded, "Cheat sheet study time completed");
          window.setTimeout(() => setXpNotice(null), 4000);
        }
      } catch {
        // Silently handle network errors
      }
    },
  });

  if (!signedIn) return null;

  return (
    <div className="space-y-2" data-testid="cheatsheet-study-timer">
      <XpTimerBanner isPaused={isPaused} reason={pauseReason} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 text-sm">
        <div className="flex items-center gap-2">
          <Clock size={16} className={isPaused ? "text-warning-text" : "text-primary-text"} />
          <span className="font-medium text-foreground">Active Study Timer</span>
          <Badge tone={isCompleted ? "good" : "neutral"} className="text-xs">
            {isCompleted ? `${studyTimeLabel(REQUIRED_SECONDS)} target reached` : `${formattedActive} / ${formattedRequired}`}
          </Badge>
          {isPaused && (
            <Badge tone="warn" className="text-xs">Paused</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {xpNotice ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded-full bg-success-subtle px-2 py-0.5 text-xs font-semibold text-success-text animate-in fade-in"
            >
              <Sparkles size={12} /> +{xpNotice} XP earned!
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              {signedIn
                ? `+${XP_VALUES.CHEAT_SHEET_TIMER} XP for ${studyTimeLabel(REQUIRED_SECONDS)} active study`
                : `Sign in to earn +${XP_VALUES.CHEAT_SHEET_TIMER} XP`}
            </span>
          )}
        </div>
      </div>
      <Progress value={progressPercent} label="Cheat sheet study progress" />
    </div>
  );
}
