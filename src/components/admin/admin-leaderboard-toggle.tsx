"use client";

import { useState, useTransition } from "react";
import { EyeOff, Trophy } from "lucide-react";
import { Spinner } from "@/components/ui";
import { toggleLeaderboardVisibility } from "@/app/actions/admin";

type AdminLeaderboardToggleProps = {
  userId: number;
  initialIncluded: boolean;
  xp?: number;
  userName?: string;
  size?: "sm" | "md";
};

export function AdminLeaderboardToggle({
  userId,
  initialIncluded,
  xp = 0,
  userName = "User",
  size = "sm",
}: AdminLeaderboardToggleProps) {
  const [included, setIncluded] = useState(initialIncluded);
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    const nextState = !included;
    setIncluded(nextState);

    startTransition(async () => {
      const res = await toggleLeaderboardVisibility(userId, nextState);
      // Rollback on failure; on success follow the server, which keeps a
      // learner who left the board themselves hidden.
      setIncluded(res.ok ? res.included : !nextState);
    });
  };

  const isVisibleOnBoard = included && xp > 0;
  const statusTooltip = included
    ? xp > 0
      ? `Active on leaderboard with ${xp} XP. Click to hide.`
      : `Enabled, but requires >0 XP to appear on public leaderboard (current: ${xp} XP). Click to hide.`
    : `Hidden from leaderboard. Click to enable.`;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={included}
      aria-label={`Toggle leaderboard visibility for ${userName}`}
      title={statusTooltip}
      disabled={isPending}
      onClick={handleToggle}
      className={`group relative press inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border font-medium select-none disabled:cursor-not-allowed ${
        size === "sm"
          ? "px-2 text-sm"
          : "px-3 text-sm"
      } ${
        included
          ? isVisibleOnBoard
            ? "border-success-border bg-success-subtle text-success-text hover:bg-success-subtle"
            : "border-warning-border bg-warning-subtle text-warning-text hover:bg-warning-subtle"
          : "border-input bg-muted text-muted-foreground hover:border-foreground hover:text-foreground"
      }`}
      data-testid={`toggle-leaderboard-${userId}`}
    >
      {isPending ? (
        <Spinner className={size === "sm" ? "size-3 text-primary-text" : "size-3.5 text-primary-text"} />
      ) : included ? (
        <Trophy
          className={`shrink-0 ${size === "sm" ? "size-3" : "size-3.5"} ${
            isVisibleOnBoard
              ? "text-success-text"
              : "text-warning-text"
          }`}
        />
      ) : (
        <EyeOff className={size === "sm" ? "size-3 shrink-0 text-muted-foreground" : "size-3.5 shrink-0 text-muted-foreground"} />
      )}

      <span className="font-semibold">
        {included ? (isVisibleOnBoard ? "Shown" : "0 XP (off)") : "Hidden"}
      </span>
    </button>
  );
}
