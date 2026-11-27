import { Award, Medal, Trophy } from "lucide-react";
import { getCourse } from "@/content";
import { SEASON_BADGE_LABELS, type SeasonBadgeTier } from "@/lib/xp/badges";
import { parseSeasonId, seasonLabel } from "@/lib/xp/seasons";

export type SeasonBadgeView = { seasonId: string; courseId: string; rank: number; entrants: number; tier: SeasonBadgeTier };

const iconFor = (tier: SeasonBadgeTier) => (tier === "top3" ? Trophy : tier === "top10" ? Medal : Award);

/**
 * Season badges from closed seasons' final standings (X5). Top 3 stands on the
 * amber `highlight` ground like the podium champion, top 10 on `primary`, top
 * 10% on `info`. Display only: the archives hold the ranks.
 */
export function SeasonBadges({ badges }: { badges: readonly SeasonBadgeView[] }) {
  if (!badges.length) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground" data-testid="season-badges-empty">
        No season badges yet. Finish a season in the top 3, the top 10 or the top 10% of a course board to earn one.
      </p>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="season-badges">
      {badges.map((badge) => {
        const Icon = iconFor(badge.tier);
        const season = parseSeasonId(badge.seasonId);
        const course = getCourse(badge.courseId)?.name ?? badge.courseId;
        return (
          <li
            key={`${badge.seasonId}|${badge.courseId}`}
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              badge.tier === "top3"
                ? "border-highlight-border bg-highlight-subtle"
                : badge.tier === "top10"
                  ? "border-primary-border bg-primary-subtle"
                  : "border-info-border bg-info-subtle"
            }`}
          >
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-full ${
                badge.tier === "top3"
                  ? "bg-highlight text-highlight-foreground"
                  : badge.tier === "top10"
                    ? "bg-primary text-primary-foreground"
                    : "bg-info text-info-foreground"
              }`}
              aria-hidden="true"
            >
              <Icon size={18} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-foreground">
                {SEASON_BADGE_LABELS[badge.tier]}
                <span className="ml-2 font-mono text-xs font-medium tabular-nums text-muted-foreground">
                  #{badge.rank} of {badge.entrants.toLocaleString()}
                </span>
              </p>
              <p className="truncate text-sm text-foreground">{course}</p>
              <p className="text-xs text-muted-foreground">{season ? seasonLabel(season) : badge.seasonId}, final standings</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
