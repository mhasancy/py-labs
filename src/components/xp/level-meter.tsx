import { Progress } from "@/components/ui";
import { cn } from "@/lib/utils";
import { levelProgress } from "@/lib/xp/levels";

/**
 * Level and the way to the next one (XP_SEASONS_PLAN.md section 3). Server
 * safe: the level is computed from the lifetime XP it is given, never stored.
 */
export function LevelMeter({ xp, className, titled = true }: { xp: number; className?: string; /** False where the page's heading already says the level; the XP stands there instead. */ titled?: boolean }) {
  const progress = levelProgress(xp);
  return (
    <div className={cn("space-y-2", className)} data-testid="level-meter">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-lg font-bold tracking-tight">{titled ? `Level ${progress.level}` : `${xp.toLocaleString()} XP`}</p>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold tabular-nums text-foreground">{progress.toNext.toLocaleString()}</span> XP to level {progress.level + 1}
        </p>
      </div>
      <Progress
        value={progress.percent}
        label={`Level ${progress.level}, ${progress.percent}% of the way to level ${progress.level + 1}`}
      />
      <p className="flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>{progress.floor.toLocaleString()} XP</span>
        <span>{progress.next.toLocaleString()} XP</span>
      </p>
    </div>
  );
}
