"use client";

import { useState, useTransition } from "react";
import { EyeOff, Loader2, Trophy } from "lucide-react";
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
      if (!res.ok) {
        // Rollback on failure
        setIncluded(!nextState);
      }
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
      className={`group relative inline-flex items-center gap-1.5 rounded-full border font-medium transition-all duration-150 select-none cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
        size === "sm"
          ? "px-2.5 py-0.5 text-xs"
          : "px-3 py-1 text-xs sm:text-sm"
      } ${
        included
          ? isVisibleOnBoard
            ? "border-success-border bg-success-subtle text-success-text hover:bg-success-subtle"
            : "border-warning-border bg-warning-subtle text-warning-text hover:bg-warning-subtle"
          : "border-border bg-muted text-muted-foreground hover:border-foreground hover:text-foreground"
      }`}
      data-testid={`toggle-leaderboard-${userId}`}
    >
      {isPending ? (
        <Loader2 size={size === "sm" ? 12 : 14} className="animate-spin text-primary-text shrink-0" />
      ) : included ? (
        <Trophy
          size={size === "sm" ? 12 : 14}
          className={`shrink-0 ${
            isVisibleOnBoard
              ? "text-success-text"
              : "text-warning-text"
          }`}
        />
      ) : (
        <EyeOff size={size === "sm" ? 12 : 14} className="shrink-0 text-muted-foreground" />
      )}

      <span className="font-semibold tracking-tight">
        {included ? (isVisibleOnBoard ? "Shown" : "0 XP (Off)") : "Hidden"}
      </span>

      {/* Visual toggle switch dot */}
      <span
        className={`ml-0.5 size-1.5 rounded-full transition-colors ${
          included
            ? isVisibleOnBoard
              ? "bg-success"
              : "bg-warning"
            : "bg-muted-foreground"
        }`}
      />
    </button>
  );
}
