import type { Metadata } from "next";
import { Award, Crown, Medal } from "lucide-react";
import { Badge, EmptyState } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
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

  const yourRow = rows.find((row) => row.isYou);
  const header = (lede: string) => (
    <section aria-labelledby="leaderboard-title" className="grid gap-8 rounded-2xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
      <div className="space-y-4 lg:col-span-8">
        <Eyebrow>Community progress</Eyebrow>
        <h1 id="leaderboard-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
          Leaderboard
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground">{lede}</p>
      </div>
      {user ? (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:col-span-4" data-testid="leaderboard-you">
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Your rank</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">
              {yourRow ? `#${yourRow.position}` : yourRank ? `#${yourRank.toLocaleString()}` : "-"}
            </dd>
          </div>
          <div className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">Your XP</dt>
            <dd className="mt-1 font-mono text-2xl font-medium tabular-nums text-primary-text">
              {yourRow ? yourRow.xp.toLocaleString() : "-"}
            </dd>
          </div>
        </dl>
      ) : null}
    </section>
  );

  if (!rows.length)
    return (
      <div className="mx-auto max-w-6xl space-y-10">
        {header("See how learning momentum is building across the community.")}
        <EmptyState
          title="No learners on the board yet"
          body="Complete a lesson, exercise, or quiz to become one of the first learners here."
        />
      </div>
    );

  // Podium order on wide screens: second, first, third, so the winner stands in the middle.
  const podium = rows.slice(0, 3);
  const podiumOrder = ["sm:order-2", "sm:order-1", "sm:order-3"];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      {header("Ranked by XP, then lessons completed and learner name. XP comes only from verified learning: lessons, server-marked quizzes and exams.")}
      <p className="text-sm text-muted-foreground" data-testid="leaderboard-refresh-note">
        {refreshNote}
        {yourRank ? ` Your current rank: #${yourRank.toLocaleString()}.` : ""}
      </p>

      <section className="grid items-end gap-4 sm:grid-cols-3" aria-label="Top learners">
        {podium.map((row, index) => {
          const Icon = iconFor(row.position);
          const first = row.position === 1;
          return (
            <article
              key={row.userId}
              className={`relative overflow-hidden rounded-xl border p-5 sm:p-6 ${podiumOrder[index]} ${
                first ? "border-highlight-border bg-highlight-subtle sm:pb-12" : "border-border bg-card sm:pb-8"
              } ${row.isYou ? "ring-2 ring-primary" : ""}`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium ${
                    first ? "border-highlight-border bg-background text-highlight-text" : "border-border bg-background text-foreground"
                  }`}
                >
                  #{row.position} {first ? "Champion" : row.position === 2 ? "Runner-up" : "Third"}
                </span>
                <span
                  className={`flex size-10 items-center justify-center rounded-full ${
                    first ? "bg-highlight text-highlight-foreground" : "border border-border bg-background text-muted-foreground"
                  }`}
                  aria-hidden="true"
                >
                  <Icon size={18} />
                </span>
              </div>
              <p className="mt-5 truncate text-lg font-bold text-foreground">
                {row.name}
                {row.isYou ? (
                  <Badge tone="primary" className="ml-2">
                    You
                  </Badge>
                ) : null}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {plural(row.lessonsCompleted, "lesson")} · {plural(row.exercisesPassed, "exercise")}
                {row.otherXp > 0 ? ` · ${row.otherXp.toLocaleString()} other` : ""}
              </p>
              <p className="mt-4 font-mono text-3xl font-medium tabular-nums text-foreground">
                {row.xp.toLocaleString()} <span className="text-sm text-primary-text">XP</span>
              </p>
            </article>
          );
        })}
      </section>

      <div className="overflow-hidden rounded-xl border border-border bg-popover shadow-card">
        <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
          <span className="font-mono text-muted-foreground">top {LEADERBOARD_TOP}</span>
          {user ? <span className="text-muted-foreground">Your row is lit</span> : null}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <caption className="sr-only">Leaderboard, top {LEADERBOARD_TOP} learners by XP</caption>
            <thead className="bg-muted text-xs text-muted-foreground">
              <tr className="border-b border-border-subtle">
                <th scope="col" className="px-4 pt-3 pb-0 font-semibold" rowSpan={2}>Rank</th>
                <th scope="col" className="px-4 pt-3 pb-0 font-semibold" rowSpan={2}>Name</th>
                <th scope="col" className="px-4 pt-3 pb-0 text-right font-semibold tabular-nums" rowSpan={2}>Total XP</th>
                <th
                  scope="colgroup"
                  colSpan={3}
                  className="border-b border-border-subtle px-4 pt-2 pb-0 text-center text-3xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  Activity
                </th>
                <th scope="col" className="px-3 pt-3 pb-0 text-center font-semibold" rowSpan={2}>Accuracy</th>
                <th scope="col" className="px-4 pt-3 pb-0 text-right font-semibold" rowSpan={2}>Platform XP</th>
              </tr>
              <tr className="border-b border-border">
                <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-center font-medium">Lessons</th>
                <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-center font-medium">Exercises</th>
                <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-center font-medium">Quizzes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.userId}
                  data-testid={`row-leaderboard-${row.userId}`}
                  aria-current={row.isYou ? "true" : undefined}
                  className={`row-sweep border-t border-border-subtle ${row.isYou ? "bg-primary-subtle" : ""}`}
                >
                  <td className="px-4 py-3 font-mono tabular-nums text-muted-foreground">#{row.position}</td>
                  <td className="px-4 py-3 font-medium">
                    {row.name}
                    {row.isYou ? (
                      <Badge tone="primary" className="ml-2">
                        You
                      </Badge>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-medium tabular-nums text-primary-text">
                    {row.xp.toLocaleString()}
                    <span className="ml-0.5 text-3xs font-semibold">XP</span>
                  </td>
                  {[row.lessonsCompleted, row.exercisesPassed, row.quizzesTaken].map((value, index) => (
                    <td key={index} className="px-3 py-3 text-center font-mono tabular-nums">
                      {value > 0 ? value : <span className="text-muted-foreground">-</span>}
                    </td>
                  ))}
                  <td className="px-3 py-3 text-center tabular-nums">
                    {row.quizzesTaken > 0 ? (
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${
                          row.accuracy >= 80
                            ? "bg-success-subtle text-success-text"
                            : row.accuracy >= 50
                              ? "bg-warning-subtle text-warning-text"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {row.accuracy}%
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {row.otherXp > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        {row.otherXp.toLocaleString()}
                        <span className="text-3xs"> XP</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
