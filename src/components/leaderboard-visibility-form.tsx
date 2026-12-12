"use client";

/**
 * "Show me on the leaderboard" (improvement guide WI-22). One press leaves or
 * rejoins every board; the server's answer, including an administrator's
 * hide, is read out in the status line.
 */
import { useState, useTransition } from "react";
import { EyeOff, Loader2, Trophy } from "lucide-react";
import { setMyLeaderboardVisibility } from "@/app/actions/auth";

export function LeaderboardVisibilityForm({ initialShown }: { initialShown: boolean }) {
  const [shown, setShown] = useState(initialShown);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !shown;
    setShown(next);
    setMessage(null);
    startTransition(async () => {
      const result = await setMyLeaderboardVisibility(next);
      setShown(result.ok ? result.shown : !next);
      setMessage(result.message);
    });
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-describedby="leaderboard-visibility-hint"
        disabled={pending}
        onClick={toggle}
        className={`press tap inline-flex items-center gap-2 rounded-md border px-3 py-2 text-base font-medium disabled:cursor-not-allowed ${
          shown ? "border-success-border bg-success-subtle text-success-text" : "border-input bg-muted text-muted-foreground"
        }`}
        data-testid="switch-leaderboard-visibility"
      >
        {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : shown ? <Trophy aria-hidden="true" className="size-4" /> : <EyeOff aria-hidden="true" className="size-4" />}
        <span>Show me on the leaderboard</span>
        <span className="text-sm font-semibold">{shown ? "On" : "Off"}</span>
      </button>
      <p id="leaderboard-visibility-hint" className="text-sm text-muted-foreground">
        Others see your first name, last initial and XP. Turn this off to leave the board.
      </p>
      <p role="status" aria-live="polite" className="text-sm" data-testid="text-leaderboard-visibility-status">
        {message}
      </p>
    </div>
  );
}
