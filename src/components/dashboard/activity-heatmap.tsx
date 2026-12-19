import { activityHeatmap } from "@/db/queries/analytics";
import { heatmapWindowStart } from "@/lib/heatmap-window";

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
  // The first 120 days fill in from the joining day; after that the window ends today.
  const startMs = heatmapWindowStart(createdAt, HEATMAP_DAYS);
  const heatmap = await activityHeatmap(userId, HEATMAP_DAYS, startMs);
  const columns = Math.ceil(heatmap.length / HEATMAP_ROWS);
  return (
        <section data-testid="heatmap" aria-labelledby="heatmap-title">
          <h2 id="heatmap-title" className="text-title">Learning activity</h2>
          <p className="max-w-2xl text-base text-muted-foreground">
            Completed lessons, saved coding practice, and finished quizzes, day
            by day. Your first 120 days fill in from the day you joined; after
            that it shows your latest 120 days.
          </p>
          {/* Filling row-wise keeps consecutive days running left to right. */}
          <div
            className="mt-block grid w-full gap-1"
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
                      ? "bg-primary-border"
                      : "bg-primary";
              const activityLabel = `${day.day}: ${day.count} ${
                day.count === 1 ? "activity" : "activities"
              }`;
              return (
                <div
                  key={day.day}
                  role="listitem"
                  className={`aspect-square rounded-xs heatmap-pop ${intensity}`}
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
            <span className="size-3 rounded-xs bg-muted" />
            <span className="size-3 rounded-xs bg-primary-subtle" />
            <span className="size-3 rounded-xs bg-primary-border" />
            <span className="size-3 rounded-xs bg-primary" />
            <span>More</span>
          </div>
        </section>
  );
}
