import { Progress } from "@/components/ui";
import { cn } from "@/lib/utils";
import { levelProgress } from "@/lib/xp/levels";

/**
 * Level and the way to the next one (XP_SEASONS_PLAN.md section 3). Server
 * safe: the level is computed from the lifetime XP it is given, never stored.
 */
export function LevelMeter({ xp, className }: { xp: number; className?: string }) {
  const progress = levelProgress(xp);
  return (
    <div className={cn("space-y-2", className)} data-testid="level-meter">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-mono text-sm font-medium text-primary-text">Level {progress.level}</p>
        <p className="text-xs text-muted-foreground">
          <span className="font-mono tabular-nums text-foreground">{progress.toNext.toLocaleString()}</span> XP to level {progress.level + 1}
        </p>
      </div>
      <Progress
        value={progress.percent}
        label={`Level ${progress.level}, ${progress.percent}% of the way to level ${progress.level + 1}`}
      />
      <p className="flex justify-between font-mono text-2xs tabular-nums text-muted-foreground">
        <span>{progress.floor.toLocaleString()} XP</span>
        <span>{progress.next.toLocaleString()} XP</span>
      </p>
    </div>
  );
}
