import type { Metadata } from "next";
import { Award, Crown, Medal } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { leaderboard } from "@/db/queries/analytics";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "See the leading learners in PyLabs.",
};
const iconFor = (position: number) =>
  position === 1 ? Crown : position === 2 ? Medal : Award;

/** "1 lesson" reads better than "1 lessons" on the podium cards. */
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default async function LeaderboardPage() {
  const user = await currentUser();
  const rows = (await leaderboard()).map((row, index) => ({
    ...row,
    position: index + 1,
    isYou: row.userId === user?.id,
  }));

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
                  {row.otherXp > 0 ? ` · +${row.otherXp.toLocaleString()} other` : ""}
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
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-bg-subtle text-xs font-semibold text-muted-fg">
              <tr>
                <th className="px-4 py-3 font-semibold">Rank</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">XP</th>
                <th className="px-4 py-3 font-semibold">Lessons</th>
                <th className="px-4 py-3 font-semibold">Exercises</th>
                <th className="px-4 py-3 font-semibold">Quiz points</th>
                <th className="px-4 py-3 font-semibold">Accuracy</th>
                <th className="px-4 py-3 font-semibold">Other XP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.userId}
                  data-testid={`row-leaderboard-${row.userId}`}
                  className={`border-t border-border row-sweep ${row.isYou ? "bg-primary/10" : ""}`}
                >
                  <td className="px-4 py-3 font-medium tabular-nums">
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
                  <td className="px-4 py-3 tabular-nums font-semibold">
                    {row.xp.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.lessonsCompleted}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.exercisesPassed}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{row.quizPoints}</td>
                  <td className="px-4 py-3 tabular-nums">{row.accuracy}%</td>
                  <td className="px-4 py-3 tabular-nums font-medium text-muted-fg">
                    {row.otherXp > 0 ? `+${row.otherXp.toLocaleString()}` : row.otherXp.toLocaleString()}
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
