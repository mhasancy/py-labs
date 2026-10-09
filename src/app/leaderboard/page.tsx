import type { Metadata } from "next";
import { Award, Crown, Medal } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { LEADERBOARD_TOP, leaderboardSnapshot, rankForUser } from "@/db/queries/analytics";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "See the leading learners in PyLabs.",
};
const iconFor = (position: number) =>
  position === 1 ? Crown : position === 2 ? Medal : Award;

/** "1 lesson" reads better than "1 lessons" on the podium cards. */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "1 h 23 min" / "45 min"; never below 1 min. */
function untilLabel(ms: number) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}
const utcClock = (ms: number) => `${new Date(ms).toISOString().slice(11, 16)} UTC`;

export default async function LeaderboardPage() {
  const [user, board] = await Promise.all([
    currentUser(),
    leaderboardSnapshot(),
  ]);
  const rows = board.rows.map((row, index) => ({
    ...row,
    position: index + 1,
    isYou: row.userId === user?.id,
  }));
  const refreshNote = `Top ${LEADERBOARD_TOP}, refreshed every 2 hours. Last updated ${utcClock(board.updatedAt)}; next refresh in ${untilLabel(board.msUntilRefresh)} (${utcClock(board.nextRefreshAt)}).`;
  // Outside the top 20 a learner would otherwise never see their own standing.
  const yourRank = user && !rows.some((row) => row.isYou) ? await rankForUser(user.id) : null;

  if (!rows.length)
    return (
      <div className="mx-auto max-w-5xl space-y-8">
        <PageHeader
          eyebrow="Community progress"
          title="Leaderboard"
          lead="See how learning momentum is building across the community."
        />
        <EmptyState
          title="No learners on the board yet"
          body="Complete a lesson, exercise, or quiz to become one of the first learners here."
        />
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Community progress"
        title="Leaderboard"
        lead="Ranked by XP, then lessons completed and learner name."
      />
      <p className="text-sm text-muted-fg" data-testid="leaderboard-refresh-note">
        {refreshNote}
        {yourRank ? ` Your current rank: #${yourRank.toLocaleString()}.` : ""}
      </p>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Top learners">
        {rows.slice(0, 3).map((row) => {
          const Icon = iconFor(row.position);
          const isFirst = row.position === 1;
          const isSecond = row.position === 2;

          const podiumStyle = isFirst
            ? "border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-card to-card shadow-lg shadow-amber-500/5"
            : isSecond
              ? "border-zinc-400/40 bg-gradient-to-b from-zinc-400/15 via-card to-card"
              : "border-orange-500/40 bg-gradient-to-b from-orange-500/10 via-card to-card";

          const iconColor = isFirst
            ? "text-amber-700 dark:text-amber-400"
            : isSecond
              ? "text-zinc-600 dark:text-zinc-300"
              : "text-orange-700 dark:text-orange-400";

          return (
            <Card
              key={row.userId}
              className={`min-h-48 p-6 hover-lift relative overflow-hidden ${podiumStyle} ${row.isYou ? "ring-2 ring-primary" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    isFirst
                      ? "bg-amber-500/15 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-500/40"
                      : isSecond
                        ? "bg-zinc-400/25 dark:bg-zinc-400/20 text-zinc-900 dark:text-zinc-200 border border-zinc-500/40"
                        : "bg-orange-500/15 dark:bg-orange-500/20 text-orange-900 dark:text-orange-300 border border-orange-500/40"
                  }`}
                >
                  #{row.position} {isFirst ? "Champion" : isSecond ? "Runner-up" : "Third"}
                </span>
                <div className={`p-2 rounded-xl bg-card/80 border border-border/60 ${iconColor}`}>
                  <Icon size={20} />
                </div>
              </div>
              <div className="mt-5">
                <p className="truncate text-lg font-bold text-fg">
                  {row.name}
                  {row.isYou ? (
                    <span className="ml-2 text-xs font-semibold text-primary rounded-md bg-primary/15 px-2 py-0.5">You</span>
                  ) : null}
                </p>
                <p className="mt-1 text-xs text-muted-fg font-medium">
                  {plural(row.lessonsCompleted, "lesson")} ·{" "}
                  {plural(row.exercisesPassed, "exercise")}
                  {row.otherXp > 0 ? ` · ${row.otherXp.toLocaleString()} other` : ""}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between">
                <span className="text-xs text-muted-fg font-medium">Total Score</span>
                <span className="text-xl font-bold tabular-nums text-fg">
                  {row.xp.toLocaleString()} <span className="text-xs text-primary font-semibold">XP</span>
                </span>
              </div>
            </Card>
          );
        })}
      </section>
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm border-collapse">
            <thead className="bg-bg-subtle text-xs text-muted-fg">
              {/* Group header row */}
              <tr className="border-b border-border/60">
                <th className="px-4 pt-3 pb-0 font-semibold" rowSpan={2}>Rank</th>
                <th className="px-4 pt-3 pb-0 font-semibold" rowSpan={2}>Name</th>
                <th className="px-4 pt-3 pb-0 font-semibold tabular-nums text-right" rowSpan={2}>Total XP</th>
                {/* Activity group */}
                <th
                  colSpan={3}
                  className="px-4 pt-2 pb-0 text-center text-3xs font-bold uppercase tracking-wider text-muted-fg/60 border-b border-border/40"
                >
                  Activity
                </th>
                <th className="px-3 pt-3 pb-0 font-semibold text-center" rowSpan={2}>Accuracy</th>
                <th className="px-4 pt-3 pb-0 font-semibold text-right" rowSpan={2}>Platform XP</th>
              </tr>
              {/* Sub-header row */}
              <tr className="border-b border-border">
                <th className="px-3 py-1.5 font-medium text-center whitespace-nowrap">Lessons</th>
                <th className="px-3 py-1.5 font-medium text-center whitespace-nowrap">Exercises</th>
                <th className="px-3 py-1.5 font-medium text-center whitespace-nowrap">Quizzes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.userId}
                  data-testid={`row-leaderboard-${row.userId}`}
                  className={`border-t border-border row-sweep ${row.isYou ? "bg-primary/10" : ""}`}
                >
                  <td className="px-4 py-3 font-medium tabular-nums text-muted-fg">
                    #{row.position}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {row.name}
                    {row.isYou ? (
                      <Badge tone="primary" className="ml-2">
                        You
                      </Badge>
                    ) : null}
                  </td>
                  {/* Total XP */}
                  <td className="px-4 py-3 tabular-nums font-bold text-primary text-right whitespace-nowrap">
                    {row.xp.toLocaleString()}
                    <span className="ml-0.5 text-3xs font-semibold text-primary/70">XP</span>
                  </td>
                  {/* Lessons */}
                  <td className="px-3 py-3 tabular-nums text-center">
                    {row.lessonsCompleted > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-semibold text-fg">
                        {row.lessonsCompleted}
                      </span>
                    ) : (
                      <span className="text-muted-fg/40">—</span>
                    )}
                  </td>
                  {/* Exercises */}
                  <td className="px-3 py-3 tabular-nums text-center">
                    {row.exercisesPassed > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-semibold text-fg">
                        {row.exercisesPassed}
                      </span>
                    ) : (
                      <span className="text-muted-fg/40">—</span>
                    )}
                  </td>
                  {/* Quizzes taken */}
                  <td className="px-3 py-3 tabular-nums text-center">
                    {row.quizzesTaken > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-bg-subtle px-2 py-0.5 text-xs font-semibold text-fg">
                        {row.quizzesTaken}
                      </span>
                    ) : (
                      <span className="text-muted-fg/40">—</span>
                    )}
                  </td>
                  {/* Accuracy */}
                  <td className="px-3 py-3 tabular-nums text-center">
                    {row.quizzesTaken > 0 ? (
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold tabular-nums ${
                        row.accuracy >= 80
                          ? "bg-good/15 text-good"
                          : row.accuracy >= 50
                            ? "bg-warn/15 text-warn"
                            : "bg-bg-subtle text-muted-fg"
                      }`}>
                        {row.accuracy}%
                      </span>
                    ) : (
                      <span className="text-muted-fg/40">—</span>
                    )}
                  </td>
                  {/* Platform XP */}
                  <td className="px-4 py-3 tabular-nums text-right">
                    {row.otherXp > 0 ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-bg-subtle px-2 py-0.5 text-xs font-medium text-muted-fg">
                        {row.otherXp.toLocaleString()}
                        <span className="text-3xs">XP</span>
                      </span>
                    ) : (
                      <span className="text-muted-fg/40">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

    </div>
  );
}
