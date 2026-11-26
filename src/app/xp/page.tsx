import type { Metadata } from "next";
import { Award, Flame, History, Info, Layers, TrendingUp, Trophy, Zap } from "lucide-react";
import { PageHeader, Card, Badge, ButtonLink } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { progressSnapshot, rankForUser } from "@/db/queries/analytics";
import { getUserXpBreakdown, getUserXpEvents } from "@/lib/xp/service";
import { XP_TABLE } from "@/lib/xp/rules";
import { ClientDate } from "@/components/client-date";

export const metadata: Metadata = {
  title: "XP System & Tracker",
  description: "How PyLabs XP is earned from verified learning, and your personal XP history.",
};

/** History labels per ledger source (migrations 0030 and 0031). */
const SOURCE_LABELS: Record<string, string> = {
  legacy: "XP earned before the current rules",
  event: "Earlier reward",
  lesson: "Lesson completed",
  quiz: "Lesson quiz",
  quiz_perfect: "Perfect lesson quiz",
  module_exam: "Module exam passed",
  module_exam_perfect: "Perfect module exam",
  course_final: "Course final passed",
};

const CATEGORIES: { label: string; sources: string[] }[] = [
  { label: "Lessons", sources: ["lesson"] },
  { label: "Lesson quizzes", sources: ["quiz", "quiz_perfect"] },
  { label: "Exams and finals", sources: ["module_exam", "module_exam_perfect", "course_final"] },
  { label: "Before the current rules", sources: ["legacy", "event"] },
];

export default async function XpTrackerPage() {
  const user = await currentUser();
  const [snapshot, rank, events, breakdown] = user
    ? await Promise.all([
        progressSnapshot(user.id),
        rankForUser(user.id),
        getUserXpEvents(user.id, 50),
        getUserXpBreakdown(user.id),
      ])
    : [null, null, [], {} as Record<string, number>];

  return (
    <div className="mx-auto max-w-5xl space-y-10" data-testid="xp-tracker-page">
      <PageHeader
        eyebrow="Gamification & Progress"
        title="XP System & Tracker"
        lead="XP rewards verified learning: server-graded quizzes and exams, plus a small step for each lesson you complete."
      />

      {user && snapshot ? (
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary-text" /> Your XP Summary
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Verified XP</p>
                <p className="text-2xl font-bold tabular-nums text-foreground">{snapshot.xp} XP</p>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-warning-subtle text-warning-text">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Global Rank</p>
                <p className="text-2xl font-bold tabular-nums text-foreground">{rank ? `#${rank}` : "Unranked"}</p>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-warning-subtle text-warning-text">
                <Flame className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Active Streak</p>
                <p className="text-2xl font-bold tabular-nums text-foreground">
                  {snapshot.streak} {snapshot.streak === 1 ? "day" : "days"}
                </p>
              </div>
            </Card>
          </div>

          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Layers className="h-4 w-4" /> Earned XP by Category
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {CATEGORIES.map((category) => (
                <div key={category.label} className="rounded-lg border border-border bg-muted p-3">
                  <p className="text-xs text-muted-foreground">{category.label}</p>
                  <p className="text-lg font-bold tabular-nums text-foreground mt-0.5">
                    {category.sources.reduce((sum, source) => sum + (breakdown[source] ?? 0), 0)} XP
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <History className="h-4 w-4" /> Recent XP Awards
              </h3>
              <span className="text-xs text-muted-foreground">{events.length} shown</span>
            </div>

            {events.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No XP awards yet. Complete a lesson or pass a quiz to see your history.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between rounded-lg border border-border-subtle bg-muted px-3 py-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">{SOURCE_LABELS[evt.source] ?? "XP award"}</p>
                      <p className="text-2xs text-muted-foreground">
                        <ClientDate stamp={evt.createdAt} />
                      </p>
                    </div>
                    <Badge tone="good" className="tabular-nums font-semibold">+{evt.amount} XP</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>
      ) : (
        <Card className="p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-subtle text-primary-text">
            <TrendingUp className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">Track Your Learning Progress</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Sign in to earn XP for verified results, see your XP history and appear on the leaderboard.
          </p>
          <div className="pt-2">
            <ButtonLink href="/signin">Sign in or Create ID</ButtonLink>
          </div>
        </Card>
      )}

      <section className="space-y-6">
        <div className="border-b border-border pb-3">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Info className="h-5 w-5 text-primary-text" /> How PyLabs XP Works
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Only server-graded results and completed lessons earn XP. There are no penalties: XP you have earned is never taken away, and lifetime XP never resets.
          </p>
        </div>

        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm" data-testid="xp-rules-table">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="px-4 py-3 font-semibold">Action</th>
                <th scope="col" className="px-4 py-3 font-semibold">XP</th>
                <th scope="col" className="px-4 py-3 font-semibold">Rule</th>
              </tr>
            </thead>
            <tbody>
              {XP_TABLE.map((row) => (
                <tr key={row.action} className="border-b border-border-subtle last:border-0">
                  <th scope="row" className="px-4 py-3 text-left font-medium text-foreground">{row.action}</th>
                  <td className="px-4 py-3 tabular-nums">
                    <Badge tone={row.xp === "0" ? "neutral" : "good"} className="font-semibold">{row.xp} XP</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{row.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>
    </div>
  );
}
