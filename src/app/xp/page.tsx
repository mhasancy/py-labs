import type { Metadata } from "next";
import {
  Award,
  Flame,
  History,
  Info,
  Layers,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { PageHeader, Card, Badge, ButtonLink } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { progressSnapshot, rankForUser } from "@/db/queries/analytics";
import { getUserXpBreakdown, getUserXpEvents } from "@/lib/xp/service";
import { ClientDate } from "@/components/client-date";
import { XP_RULES } from "@/lib/xp/contracts";

export const metadata: Metadata = {
  title: "XP System & Tracker",
  description: "Complete guide to earning XP in PyLabs, system mechanics, and your personal XP history.",
};

const SOURCE_LABELS: Record<string, string> = {
  legacy: "XP earned before seasons",
  lesson: "Lesson completed",
  quiz_score: "Lesson quiz, better score",
  quiz_perfect: "Lesson quiz, first perfect score",
  exam_pass: "Module exam passed",
  exam_perfect: "Module exam, first perfect score",
  final_pass: "Course final passed",
};

const XP_CATEGORIES = [
  { label: "Lessons", sources: ["lesson"] },
  { label: "Lesson quizzes", sources: ["quiz_score", "quiz_perfect"] },
  { label: "Exams and finals", sources: ["exam_pass", "exam_perfect", "final_pass"] },
  { label: "Before seasons", sources: ["legacy"] },
];

const XP_RULE_ROWS = [
  { title: "Complete a lesson", body: "Once per lesson.", xp: `+${XP_RULES.lesson} XP` },
  { title: "Lesson quiz", body: `${XP_RULES.quizPerCorrect} XP per correct answer, counted on your best score. A retake earns only the improvement over your previous best.`, xp: `+${XP_RULES.quizPerCorrect} XP each` },
  { title: "Lesson quiz, perfect score", body: "The first time you score 100% on a lesson quiz.", xp: `+${XP_RULES.quizPerfect} XP` },
  { title: "Module exam pass", body: "The first time you score 80% or more, once per module.", xp: `+${XP_RULES.examPass} XP` },
  { title: "Module exam, perfect score", body: "The first time you score 100%, once per module.", xp: `+${XP_RULES.examPerfect} XP` },
  { title: "Course final pass", body: "The first time you score 80% or more, once per course. Your certificate is issued too.", xp: `+${XP_RULES.finalPass} XP` },
  { title: "Lab tasks, streaks, achievements and placement exams", body: "These count toward Lab progress, badges and unlocks, never XP. Browser results can be faked, so they cannot earn XP.", xp: "0 XP" },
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
    : [null, null, [], {}];

  return (
    <div className="mx-auto max-w-5xl space-y-10" data-testid="xp-tracker-page">
      <PageHeader
        eyebrow="Gamification & Progress"
        title="XP System & Tracker"
        lead="Experience Points (XP) reward deliberate, hands-on learning across reading, coding practice, assessments, and exploration."
      />

      {/* User's Personal XP Summary */}
      {user && snapshot ? (
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Trophy className="h-5 w-5 text-primary-text" /> Your XP Summary
            </h2>
            <Badge tone="good" className="text-xs">Active Learner</Badge>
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
                <p className="text-2xl font-bold tabular-nums text-foreground">
                  {rank ? `#${rank}` : "Unranked"}
                </p>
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

          {/* Category breakdown */}
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Layers className="h-4 w-4" /> Earned XP by Category
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {XP_CATEGORIES.map((category) => (
                <div key={category.label} className="rounded-lg border border-border bg-muted p-3">
                  <p className="text-xs text-muted-foreground">{category.label}</p>
                  <p className="text-lg font-bold tabular-nums text-foreground mt-0.5">
                    {category.sources.reduce((sum, source) => sum + (breakdown[source] ?? 0), 0)} XP
                  </p>
                </div>
              ))}
            </div>
          </Card>

          {/* Activity Log */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                <History className="h-4 w-4" /> Recent XP Events Log
              </h3>
              <span className="text-xs text-muted-foreground">{events.length} recorded events</span>
            </div>

            {events.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No XP recorded yet. Complete lessons and quizzes to see your history.
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between rounded-lg border border-border-subtle bg-muted px-3 py-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        {SOURCE_LABELS[evt.source] ?? evt.source.replace(/_/g, " ")}
                      </p>
                      <p className="text-2xs text-muted-foreground">
                        <ClientDate stamp={evt.createdAt} />
                      </p>
                    </div>
                    <Badge
                      tone={evt.amount > 0 ? "good" : evt.amount < 0 ? "bad" : "neutral"}
                      className="tabular-nums font-semibold"
                    >
                      {evt.amount > 0 ? `+${evt.amount}` : evt.amount} XP
                    </Badge>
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
            Sign in to track your personal XP earnings, view your activity log, and compete on the global leaderboard.
          </p>
          <div className="pt-2">
            <ButtonLink href="/signin">Sign in or Create ID</ButtonLink>
          </div>
        </Card>
      )}

      {/* XP rules (XP_SEASONS_PLAN section 3) */}
      <section className="space-y-6">
        <div className="border-b border-border pb-3">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Info className="h-5 w-5 text-primary-text" /> How PyLabs XP Works
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            XP comes only from verified learning: completed lessons and server-scored quizzes and exams.
            There are no penalties, and XP you have earned is never taken away.
          </p>
        </div>

        <Card className="p-5 space-y-2.5 text-xs">
          {XP_RULE_ROWS.map((rule) => (
            <div key={rule.title} className="flex items-start justify-between gap-3 rounded-lg border border-border-subtle bg-muted p-2.5">
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">{rule.title}</p>
                <p className="text-muted-foreground leading-relaxed">{rule.body}</p>
              </div>
              <Badge tone={rule.xp === "0 XP" ? "neutral" : "good"} className="shrink-0 font-semibold tabular-nums">{rule.xp}</Badge>
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-2 text-sm">
          <h3 className="font-semibold text-base">Seasons</h3>
          <p className="text-muted-foreground leading-relaxed">
            Leaderboards reset every four months (UTC): Season 1 runs January to April, Season 2 May to August
            and Season 3 September to December. Season 0 is the launch season and ends on 31 December 2026.
            Your lifetime XP and level never reset.
          </p>
        </Card>
      </section>

    </div>
  );
}
