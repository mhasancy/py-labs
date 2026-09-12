import type { Metadata } from "next";
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  FileCode,
  Flame,
  HelpCircle,
  History,
  Info,
  Layers,
  Sparkles,
  Trophy,
  UserCheck,
  Zap,
} from "lucide-react";
import { PageHeader, Card, Badge, ButtonLink } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { progressSnapshot, rankForUser } from "@/db/queries/analytics";
import { getUserXpBreakdown, getUserXpEvents } from "@/lib/xp/service";
import { PageVisitTracker } from "@/components/page-visit-tracker";

export const metadata: Metadata = {
  title: "XP System & Tracker",
  description: "Complete guide to earning XP in PyLabs, system mechanics, and your personal XP history.",
};

export default async function XpTrackerPage() {
  const user = await currentUser();
  const snapshot = user ? await progressSnapshot(user.id) : null;
  const rank = user ? await rankForUser(user.id) : null;
  const events = user ? await getUserXpEvents(user.id, 50) : [];
  const breakdown = user ? await getUserXpBreakdown(user.id) : {};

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
              <Trophy className="h-5 w-5 text-primary" /> Your XP Summary
            </h2>
            <Badge tone="good" className="text-xs">Active Learner</Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-fg">Total Verified XP</p>
                <p className="text-2xl font-bold tabular-nums text-fg">{snapshot.xp} XP</p>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-fg">Global Rank</p>
                <p className="text-2xl font-bold tabular-nums text-fg">
                  {rank ? `#${rank}` : "Unranked"}
                </p>
              </div>
            </Card>

            <Card className="p-4 flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-orange-500">
                <Flame className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-fg">Active Streak</p>
                <p className="text-2xl font-bold tabular-nums text-fg">
                  {snapshot.streak} {snapshot.streak === 1 ? "day" : "days"}
                </p>
              </div>
            </Card>
          </div>

          {/* Category breakdown */}
          <Card className="p-5 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-fg flex items-center gap-2">
              <Layers className="h-4 w-4" /> Earned XP by Category
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              <div className="rounded-lg border border-border/70 bg-bg-subtle/40 p-3">
                <p className="text-xs text-muted-fg">Lessons & Study</p>
                <p className="text-lg font-bold tabular-nums text-fg mt-0.5">
                  {(breakdown.lesson ?? 0) + (breakdown.docs_study ?? 0) + (breakdown.cheatsheet_study ?? 0)} XP
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-bg-subtle/40 p-3">
                <p className="text-xs text-muted-fg">Practice & Exercises</p>
                <p className="text-lg font-bold tabular-nums text-fg mt-0.5">
                  {(breakdown.exercise ?? 0) + (breakdown.worked_example ?? 0)} XP
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-bg-subtle/40 p-3">
                <p className="text-xs text-muted-fg">Quizzes & Exams</p>
                <p className="text-lg font-bold tabular-nums text-fg mt-0.5">
                  {(breakdown.quiz ?? 0) + (breakdown.final_exam ?? 0)} XP
                </p>
              </div>
              <div className="rounded-lg border border-border/70 bg-bg-subtle/40 p-3">
                <p className="text-xs text-muted-fg">Account & Exploration</p>
                <p className="text-lg font-bold tabular-nums text-fg mt-0.5">
                  {(breakdown.account ?? 0) + (breakdown.one_time_reward ?? 0) + (breakdown.profile_name ?? 0)} XP
                </p>
              </div>
            </div>
          </Card>

          {/* Activity Log */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-fg flex items-center gap-2">
                <History className="h-4 w-4" /> Recent XP Events Log
              </h3>
              <span className="text-xs text-muted-fg">{events.length} recorded events</span>
            </div>

            {events.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-fg">
                No recent XP events recorded yet. Complete lessons, quizzes, or practice exercises to see your history!
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {events.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between rounded-lg border border-border/50 bg-bg-subtle/30 px-3 py-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="font-medium text-fg">
                        {evt.detail ?? evt.source.replace(/_/g, " ")}
                      </p>
                      <p className="text-[11px] text-muted-fg">
                        {new Date(evt.createdAt).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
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
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">Track Your Learning Progress</h2>
          <p className="text-sm text-muted-fg max-w-md mx-auto">
            Sign in to track your personal XP earnings, view your activity log, and compete on the global leaderboard.
          </p>
          <div className="pt-2">
            <ButtonLink href="/signin">Sign in or Create ID</ButtonLink>
          </div>
        </Card>
      )}

      {/* Complete XP Rules & Mechanics Guide */}
      <section className="space-y-6">
        <div className="border-b border-border pb-3">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Info className="h-5 w-5 text-primary" /> How PyLabs XP Works
          </h2>
          <p className="text-sm text-muted-fg mt-1">
            Every point in PyLabs is earned through verified engagement. Here is the complete reward breakdown:
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Section 1: Reading & Study Time */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                <Clock className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-base">1. Reading & Study Timers</h3>
            </div>
            <ul className="space-y-2 text-sm text-muted-fg">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Lessons:</span>
                <span>Earn XP equal to the lesson&apos;s reading duration in minutes (e.g. 8 min reading = +8 XP upon completion).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Cheat Sheets:</span>
                <span><strong>+5 XP</strong> awarded after completing 5 minutes of focused study.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Documentation:</span>
                <span><strong>+15 XP</strong> awarded after completing 15 minutes of active reading.</span>
              </li>
              <li className="flex items-start gap-2 text-xs bg-bg-subtle p-2.5 rounded-md border border-border/70 text-fg">
                <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <span>
                  <strong>Anti-Abuse Rule:</strong> Timers automatically pause when you switch tabs, leave the window, or have multiple sessions open across devices.
                </span>
              </li>
            </ul>
          </Card>

          {/* Section 2: Practice & Exercises */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                <FileCode className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-base">2. Coding Practice & Exercises</h3>
            </div>
            <ul className="space-y-2 text-sm text-muted-fg">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Base Exercise XP:</span>
                <span>Tiered by exercise difficulty: <strong>5 XP</strong> (Easy), <strong>10 XP</strong> (Medium), <strong>15 XP</strong> (Hard), <strong>20 XP</strong> (Very Hard).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Proportional Hint Penalty:</span>
                <span>Each hint costs 10% of base XP (rounded to nearest whole number, min 1 XP). XP cannot drop below 0.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Solution Reveal:</span>
                <span>Viewing the solution immediately zeroes out the XP for that exercise (0 XP).</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Worked Examples:</span>
                <span><strong>+2 XP</strong> when you meaningfully edit starter code and run it to produce fresh output.</span>
              </li>
            </ul>
          </Card>

          {/* Section 3: Quizzes & Assessments */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/10 text-purple-500">
                <HelpCircle className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-base">3. Quizzes & Assessments</h3>
            </div>
            <ul className="space-y-2 text-sm text-muted-fg">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Correct Answer:</span>
                <span><strong className="text-good">+2 XP</strong> for each correct question on your first attempt.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Incorrect Answer:</span>
                <span><strong className="text-bad">-2 XP</strong> penalty for each incorrect choice.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Perfect Quiz Bonus:</span>
                <span><strong className="text-primary">+10 XP</strong> bonus for achieving a 100% score on a quiz.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Final Exam:</span>
                <span>Passing the final comprehensive exam (80%+ score) awards <strong>+50 XP</strong> and your certificate.</span>
              </li>
            </ul>
          </Card>

          {/* Section 4: Account & Profile */}
          <Card className="p-5 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-500">
                <UserCheck className="h-4 w-4" />
              </div>
              <h3 className="font-semibold text-base">4. Account Security & Identity</h3>
            </div>
            <ul className="space-y-2 text-sm text-muted-fg">
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Security Questions:</span>
                <span><strong className="text-good">+10 XP</strong> (one-time) for setting up 3 security questions.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Google Account:</span>
                <span><strong className="text-good">+10 XP</strong> (one-time) for linking Google OAuth sign-in.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Phone Verification:</span>
                <span><strong className="text-good">+10 XP</strong> (one-time) for verifying a valid phone number.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-semibold text-fg shrink-0">• Meaningful Name:</span>
                <span><strong className="text-good">+20 XP</strong> for setting your full real name (&quot;First Last&quot;). Changing to a placeholder or non-meaningful name incurs a <strong className="text-bad">-20 XP</strong> penalty.</span>
              </li>
            </ul>
          </Card>
        </div>

        {/* Section 5: Exploration & One-Time Rewards */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
              <Compass className="h-4 w-4" />
            </div>
            <h3 className="font-semibold text-base">5. Exploration & One-Time Milestones (+5 XP Each)</h3>
          </div>
          <p className="text-sm text-muted-fg">
            PyLabs rewards discovering key tools and features across the platform:
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 text-xs">
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First bookmark saved (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First visit to Bookmarks (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First visit to XP Tracker (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First personal note written (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First code run in Playground (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First daily learning goal set (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First visit to Reference docs (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First visit to Terms (+5 XP)</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-bg-subtle/30 p-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <span>First visit to Privacy Policy (+5 XP)</span>
            </div>
          </div>
        </Card>
      </section>

      {/* First-visit reward tracker */}
      <PageVisitTracker rewardKey="first_xp_tracker" />
    </div>
  );
}
