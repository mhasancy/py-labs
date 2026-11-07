import { Suspense } from "react";
import { ActivityHeatmap } from "@/components/dashboard/activity-heatmap";
import { RecentQuizAttempts } from "@/components/dashboard/recent-quiz-attempts";
import { DashboardSectionSkeleton } from "@/components/dashboard/section-skeleton";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { lessonHref } from "@/lib/lesson-url";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Layers,
  Target,
  TrendingDown,
  Trophy,
  RotateCcw,
} from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import { LESSONS, MODULES, STATS, getLesson, getModule } from "@/content";
import { DailyGoalForm } from "@/components/daily-goal-form";
import {
  dailyGoalProgress,
  progressSnapshot,
  rankForUser,
} from "@/db/queries/analytics";
import { reviewStats } from "@/db/queries/learning";
import { getActiveSessionsForUser } from "@/db/queries/sessions";
import { currentUser, currentSessionToken, signInPath } from "@/lib/session";
import { ActiveSessionsCard } from "@/components/active-sessions-card";
import { bestFinal } from "@/lib/courses";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your MahadiLabs learning progress.",
};

const percent = (part: number, total: number) =>
  total ? Math.round((part / total) * 100) : 0;
function targetLabel(scope: string, targetId: string) {
  if (scope === "final") return "Final exam";
  return scope === "module"
    ? (getModule(targetId)?.title ?? targetId)
    : (getLesson(targetId)?.title ?? targetId);
}

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/dashboard"));

  const currentToken = await currentSessionToken();
  const [progress, userRank, dailyGoal, reviews, activeSessions] = await Promise.all([
    progressSnapshot(user.id),
    rankForUser(user.id),
    dailyGoalProgress(user.id),
    reviewStats(user.id),
    getActiveSessionsForUser(user.id, currentToken ?? undefined),
  ]);
  const completedLessons = Object.values(progress.lessons).filter(
    (lesson) => lesson.completed,
  ).length;
  const passedExercises = Object.values(progress.exercises).filter(
    (exercise) => exercise.passed,
  ).length;
  const quizTotals = Object.values(progress.quizzes).reduce(
    (all, quiz) => ({
      score: all.score + quiz.best,
      total: all.total + quiz.total,
    }),
    { score: 0, total: 0 },
  );
  const quizAccuracy = percent(quizTotals.score, quizTotals.total);
  const nextLesson = LESSONS.find(
    (lesson) => !progress.lessons[lesson.id]?.completed,
  );
  const weakAreas = Object.entries(progress.quizzes)
    .map(([key, quiz]) => {
      const [scope, targetId] = key.split(":");
      return {
        key,
        scope,
        targetId,
        ...quiz,
        accuracy: percent(quiz.best, quiz.total),
      };
    })
    .sort((a, b) => a.accuracy - b.accuracy || a.best - b.best)
    .slice(0, 3);

  const finalExam = bestFinal(progress.quizzes);
  const finalPassed = Boolean(finalExam && finalExam.best / finalExam.total >= FINAL_PASS_RATIO);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Your learning space"
        title={`Welcome back, ${user.name}.`}
        lead="A clear view of your progress through the course."
        actions={
          <ButtonLink href="/certificate" variant="outline" size="sm" data-testid="link-header-certificate">
            <Award size={15} className="mr-1.5 text-primary-text" />
            {finalPassed && completedLessons === STATS.lessons ? "View Certificate" : "Certificate"}
          </ButtonLink>
        }
      />
      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 stagger-grid"
        aria-label="Learning statistics"
      >
        <Stat
          label="Total XP"
          value={progress.xp.toLocaleString()}
          hint="Earned from lesson participation and server-scored quizzes"
        />
        <Stat
          label="Leaderboard rank"
          value={userRank ? `#${userRank}` : "-"}
          hint={
            userRank
              ? "Your current course rank"
              : "Complete an activity to rank"
          }
        />
        <Stat
          label="Current streak"
          value={`${progress.streak} days`}
          hint="Consecutive active days"
        />
        <Stat
          label="Lessons complete"
          value={`${completedLessons}/${STATS.lessons}`}
        />
        <Stat
          label="Practice completed"
          value={`${passedExercises}/${STATS.exercises}`}
        />
        <Stat
          label="Quiz accuracy"
          value={`${quizAccuracy}%`}
          hint="Based on your best score for each quiz"
        />
      </section>

      {/* Learning activity */}
      <Suspense fallback={<DashboardSectionSkeleton title="Learning activity" />}>
        <ActivityHeatmap userId={user.id} createdAt={user.createdAt} />
      </Suspense>

      {/* Next action + Daily goal + Keep the momentum */}
      <section className="grid gap-6 xl:grid-cols-3">
        <Card className="border-primary-border bg-primary-subtle p-5 sm:p-6">
          {nextLesson ? (
            <>
              <Badge tone="primary">Continue learning</Badge>
              <h2 className="mt-3 text-xl font-semibold">{nextLesson.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{nextLesson.summary}</p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  {nextLesson.minutes} minute lesson
                </span>
                <ButtonLink href={lessonHref(nextLesson.id)}>
                  Continue lesson <ArrowRight size={16} />
                </ButtonLink>
              </div>
            </>
          ) : finalPassed ? (
            <>
              <Award size={32} className="text-primary-text" />
              <h2 className="mt-3 text-xl font-semibold">Course &amp; Exam Complete!</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Congratulations! You completed all {STATS.lessons} lessons and passed the final exam. Your official certificate is ready.
              </p>
              <ButtonLink href="/certificate" className="mt-5" data-testid="button-dashboard-certificate">
                View Certificate <Award size={16} />
              </ButtonLink>
            </>
          ) : (
            <>
              <CheckCircle2 size={30} className="text-primary-text" />
              <h2 className="mt-3 text-xl font-semibold">Course complete</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                You have completed every lesson. Take the final exam with 80%+ to unlock your official course completion certificate.
              </p>
              <div className="mt-5">
                <ButtonLink href="/exam/final">
                  Take final exam <Trophy size={16} />
                </ButtonLink>
              </div>
            </>
          )}
        </Card>

        <Card className="order-3 p-5 sm:p-6" data-testid="card-daily-goal">
          <div className="flex items-center gap-2">
            <Target size={18} className="text-primary-text" />
            <h2 className="text-xl font-semibold">Daily goal</h2>
          </div>
          <div className="mt-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-semibold tabular-nums">
                {dailyGoal.done}/{dailyGoal.goal}
                <span className="ml-2 text-base font-normal text-muted-foreground">
                  activities
                </span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {dailyGoal.met
                  ? "You have reached today’s goal."
                  : "Activities completed today."}
              </p>
            </div>
            <Badge tone={dailyGoal.met ? "good" : "primary"}>
              {dailyGoal.met ? "Met" : "In progress"}
            </Badge>
          </div>
          <Progress
            value={dailyGoal.pct}
            label="Daily goal progress"
            className="mt-4"
          />
          <div className="mt-5 border-t border-border pt-4">
            <DailyGoalForm initialGoal={dailyGoal.goal} compact />
          </div>
        </Card>

        <Card className="order-2 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-primary-text" />
            <h2 className="text-xl font-semibold">Keep the momentum</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            A small, consistent practice habit builds lasting fluency.
          </p>
          <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-muted p-3">
              <dt className="text-xs text-muted-foreground">Lessons</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {completedLessons}
              </dd>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <dt className="text-xs text-muted-foreground">Exercises</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {passedExercises}
              </dd>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <dt className="text-xs text-muted-foreground">Streak</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {progress.streak}
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      {/* Module progress (wider) + due for review / weak areas stacked to the right */}
      <section className="grid gap-6 xl:grid-cols-[68fr_32fr] xl:items-stretch">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-primary-text" />
            <h2 className="text-xl font-semibold">Progress by module</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Every completed lesson moves the course forward.
          </p>
          <div className="mt-5 space-y-5">
            {MODULES.map((courseModule) => {
              const complete = courseModule.lessons.filter(
                (lesson) => progress.lessons[lesson.id]?.completed,
              ).length;
              return (
                <div key={courseModule.id} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="truncate font-medium">
                        {courseModule.title}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {courseModule.blurb}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-medium tabular-nums">
                      {complete}/{courseModule.lessons.length}
                    </span>
                  </div>
                  <Progress
                    value={percent(complete, courseModule.lessons.length)}
                    label={`${courseModule.title} progress`}
                  />
                </div>
              );
            })}
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="flex-1 p-5 sm:p-6" data-testid="card-review-due">
            <div className="flex items-center gap-2">
              <RotateCcw size={18} className="text-primary-text" />
              <h2 className="text-xl font-semibold">Due for review</h2>
            </div>
            {reviews.due ? (
              <>
                <p className="mt-4 text-3xl font-semibold tabular-nums">
                  {reviews.due}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {reviews.due === 1 ? "card is ready" : "cards are ready"} for a
                  quick recall session.
                </p>
                <ButtonLink href="/review" size="sm" className="mt-5">
                  Review now <ArrowRight size={16} />
                </ButtonLink>
              </>
            ) : (
              <>
                <p className="mt-4 text-sm text-muted-foreground">
                  {reviews.total
                    ? "Nothing is due right now. Your next cards will appear here when they are ready."
                    : "Missed quiz and exam questions become review cards here."}
                </p>
                <p className="mt-5 text-sm font-medium text-success-text">
                  {reviews.mastered} mastered of {reviews.total} saved cards
                </p>
              </>
            )}
          </Card>

          {/* Weak areas */}
          <Card className="flex-1 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <TrendingDown size={18} className="text-primary-text" />
              <h2 className="text-xl font-semibold">Weak areas</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Your lowest best scores are the best places to revisit.
            </p>
            {weakAreas.length ? (
              <ul className="mt-4 divide-y divide-border" role="list">
                {weakAreas.map((area) => {
                  const href =
                    area.scope === "lesson"
                      ? `/quiz/${area.targetId}`
                      : area.scope === "module"
                        ? `/exam/module/${area.targetId}`
                        : "/exam/final";
                  return (
                    <li
                      key={area.key}
                      className="flex flex-wrap items-center gap-3 py-3"
                    >
                      <div className="min-w-40 flex-1">
                        <p className="text-sm font-medium">
                          {targetLabel(area.scope, area.targetId)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Best {area.best}/{area.total} · {area.accuracy}%
                        </p>
                      </div>
                      <ButtonLink href={href} size="sm" variant="outline">
                        Retake
                      </ButtonLink>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Finish a quiz to see focused retake suggestions.
              </p>
            )}
          </Card>
        </div>
      </section>

      <ActiveSessionsCard sessions={activeSessions} />

      <Suspense fallback={<DashboardSectionSkeleton title="Recent quiz attempts" />}>
        <RecentQuizAttempts userId={user.id} />
      </Suspense>
    </div>
  );
}
