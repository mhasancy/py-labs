import { Activity } from "lucide-react";
import { Card } from "@/components/ui";
import { activityHeatmap } from "@/db/queries/analytics";

/** Five days per column keeps the block short while filling the card width. */
const HEATMAP_ROWS = 5;
const HEATMAP_DAYS = 120;

/** Server-only streaming section: no chart library or learner data in a new client bundle. */
export async function ActivityHeatmap({
  userId,
  createdAt,
}: {
  userId: number;
  createdAt: number;
}) {
  // Anchor the first square on the account-creation day (UTC), then 120 days on.
  const created = new Date(createdAt);
  const startMs = Date.UTC(
    created.getUTCFullYear(),
    created.getUTCMonth(),
    created.getUTCDate(),
  );
  const heatmap = await activityHeatmap(userId, HEATMAP_DAYS, startMs);
  const columns = Math.ceil(heatmap.length / HEATMAP_ROWS);
  return (
        <Card className="p-5 sm:p-6" data-testid="heatmap">
          <div className="flex items-center gap-2">
            <Activity size={18} className="text-primary-text" />
            <h2 className="text-xl font-semibold">Learning activity</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Completed lessons, saved coding practice, and finished quizzes over
            your first 120 days, starting the day you joined.
          </p>
          {/* Filling row-wise keeps consecutive days running left to right. */}
          <div
            className="mt-5 grid w-full gap-1"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${HEATMAP_ROWS}, minmax(0, 1fr))`,
              gridAutoFlow: "row",
            }}
            role="list"
            aria-label="Learning activity heatmap"
          >
            {heatmap.map((day, index) => {
              const intensity =
                day.count === 0
                  ? "bg-muted"
                  : day.count === 1
                    ? "bg-primary-subtle"
                    : day.count === 2
                      ? "bg-primary"
                      : day.count === 3
                        ? "bg-primary"
                        : "bg-primary";
              const activityLabel = `${day.day}: ${day.count} ${
                day.count === 1 ? "activity" : "activities"
              }`;
              return (
                <div
                  key={day.day}
                  role="listitem"
                  className={`aspect-square rounded-sm heatmap-pop ${intensity}`}
                  title={activityLabel}
                  aria-label={activityLabel}
                  data-testid={`heatmap-cell-${day.day}`}
                  style={{ animationDelay: `${Math.min(index * 4, 400)}ms` }}
                />
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted-foreground">
            <span>Less</span>
            <span className="h-3 w-3 rounded-sm bg-muted" />
            <span className="h-3 w-3 rounded-sm bg-primary-subtle" />
            <span className="h-3 w-3 rounded-sm bg-primary" />
            <span className="h-3 w-3 rounded-sm bg-primary" />
            <span className="h-3 w-3 rounded-sm bg-primary" />
            <span>More</span>
          </div>
        </Card>
  );
}
