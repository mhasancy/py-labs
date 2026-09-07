import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Target,
  Trophy,
  RotateCcw,
} from "lucide-react";
import {
  Badge,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import { LESSONS, MODULES, STATS, getLesson, getModule } from "@/content";
import { DailyGoalForm } from "@/components/daily-goal-form";
import {
  activityHeatmap,
  dailyGoalProgress,
  progressSnapshot,
  rankForUser,
  recentQuizAttempts,
  reviewStats,
} from "@/lib/queries";
import { currentUser, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your MahadiLabs learning progress.",
};

import { formatDateTime } from "@/lib/date";

const percent = (part: number, total: number) =>
  total ? Math.round((part / total) * 100) : 0;
const formatDate = (stamp: number) => formatDateTime(stamp);
function targetLabel(scope: string, targetId: string) {
  if (scope === "final") return "Final exam";
  return scope === "module"
    ? (getModule(targetId)?.title ?? targetId)
    : (getLesson(targetId)?.title ?? targetId);
}

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/dashboard"));

  const [progress, userRank] = await Promise.all([
    progressSnapshot(user.id),
    rankForUser(user.id),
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
  const recentQuizzes = await recentQuizAttempts(user.id, 10);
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

  const dailyGoal = await dailyGoalProgress(user.id);
  const heatmap = await activityHeatmap(user.id);
  const reviews = await reviewStats(user.id);
  const finalExam = progress.quizzes["final:all"];
  const finalPassed = Boolean(finalExam && finalExam.best / finalExam.total >= 0.8);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        eyebrow="Your learning space"
        title={`Welcome back, ${user.name}.`}
        lead="A clear view of your progress through the course."
        actions={
          <ButtonLink href="/certificate" variant="outline" size="sm" data-testid="link-header-certificate">
            <Award size={15} className="mr-1.5 text-primary" />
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
          hint="Earned from lessons, exercises, and quizzes"
        />
        <Stat
          label="Leaderboard rank"
          value={userRank ? `#${userRank}` : "—"}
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
          label="Exercises passed"
          value={`${passedExercises}/${STATS.exercises}`}
        />
        <Stat
          label="Quiz accuracy"
          value={`${quizAccuracy}%`}
          hint="Based on your best score for each quiz"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5 sm:p-6" data-testid="card-daily-goal">
          <div className="flex items-center gap-2">
            <Target size={18} className="text-primary" />
            <h2 className="text-xl font-semibold">Daily goal</h2>
          </div>
          <div className="mt-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-semibold tabular-nums">
                {dailyGoal.done}/{dailyGoal.goal}
              </p>
              <p className="mt-1 text-sm text-muted-fg">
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

        <Card className="p-5 sm:p-6" data-testid="card-review-due">
          <div className="flex items-center gap-2">
            <RotateCcw size={18} className="text-primary" />
            <h2 className="text-xl font-semibold">Due for review</h2>
          </div>
          {reviews.due ? (
            <>
              <p className="mt-4 text-3xl font-semibold tabular-nums">
                {reviews.due}
              </p>
              <p className="mt-1 text-sm text-muted-fg">
                {reviews.due === 1 ? "card is ready" : "cards are ready"} for a
                quick recall session.
              </p>
              <ButtonLink href="/review" size="sm" className="mt-5">
                Review now <ArrowRight size={16} />
              </ButtonLink>
            </>
          ) : (
            <>
              <p className="mt-4 text-sm text-muted-fg">
                {reviews.total
                  ? "Nothing is due right now. Your next cards will appear here when they are ready."
                  : "Missed lesson-quiz questions become review cards here."}
              </p>
              <p className="mt-5 text-sm font-medium text-good">
                {reviews.mastered} mastered of {reviews.total} saved cards
              </p>
            </>
          )}
        </Card>

        <Card className="p-5 sm:p-6 xl:col-span-2" data-testid="heatmap">
          <h2 className="text-xl font-semibold">Learning activity</h2>
          <p className="mt-1 text-sm text-muted-fg">
            Completed lessons, passed exercises, and finished quizzes over the
            last 17 weeks.
          </p>
          {/* Filling by column keeps each seven-day week together on the grid. */}
          <div
            className="mt-5 grid grid-flow-col grid-cols-[repeat(17,minmax(0,1fr))] [grid-template-rows:repeat(7,minmax(0,1fr))] gap-1"
            aria-label="Learning activity heatmap"
          >
            {heatmap.map((day, index) => {
              const intensity =
                day.count === 0
                  ? "bg-bg-subtle"
                  : day.count === 1
                    ? "bg-primary/25"
                    : day.count === 2
                      ? "bg-primary/50"
                      : day.count === 3
                        ? "bg-primary/75"
                        : "bg-primary";
              const activityLabel = `${day.day}: ${day.count} ${
                day.count === 1 ? "activity" : "activities"
              }`;
              return (
                <div
                  key={day.day}
                  className={`aspect-square rounded-sm heatmap-pop ${intensity}`}
                  title={activityLabel}
                  aria-label={activityLabel}
                  data-testid={`heatmap-cell-${day.day}`}
                  style={{ animationDelay: `${Math.min(index * 4, 400)}ms` }}
                />
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted-fg">
            <span>Less</span>
            <span className="h-3 w-3 rounded-sm bg-bg-subtle" />
            <span className="h-3 w-3 rounded-sm bg-primary/25" />
            <span className="h-3 w-3 rounded-sm bg-primary/50" />
            <span className="h-3 w-3 rounded-sm bg-primary/75" />
            <span className="h-3 w-3 rounded-sm bg-primary" />
            <span>More</span>
          </div>
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Progress by module</h2>
          <p className="mt-1 text-sm text-muted-fg">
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
                    <div>
                      <h3 className="font-medium">{courseModule.title}</h3>
                      <p className="mt-0.5 text-xs text-muted-fg">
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
        <Card className="self-start border-primary/30 bg-primary/5 p-5 sm:p-6">
          {nextLesson ? (
            <>
              <Badge tone="primary">Continue learning</Badge>
              <h2 className="mt-3 text-xl font-semibold">{nextLesson.title}</h2>
              <p className="mt-2 text-sm text-muted-fg">{nextLesson.summary}</p>
              <p className="mt-4 text-sm text-muted-fg">
                {nextLesson.minutes} minute lesson
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <ButtonLink href={`/lesson/${nextLesson.id}`}>
                  Continue lesson <ArrowRight size={16} />
                </ButtonLink>
                <ButtonLink href="/certificate" variant="outline" size="sm" className="text-xs">
                  <Award size={14} className="mr-1 text-primary" /> Certificate
                </ButtonLink>
              </div>
            </>
          ) : finalPassed ? (
            <>
              <Award size={32} className="text-primary" />
              <h2 className="mt-3 text-xl font-semibold">Course & Exam Complete!</h2>
              <p className="mt-2 text-sm text-muted-fg">
                Congratulations! You completed all {STATS.lessons} lessons and passed the final exam. Your official certificate is ready.
              </p>
              <ButtonLink href="/certificate" className="mt-5" data-testid="button-dashboard-certificate">
                View Certificate <Award size={16} />
              </ButtonLink>
            </>
          ) : (
            <>
              <CheckCircle2 size={30} className="text-primary" />
              <h2 className="mt-3 text-xl font-semibold">Course complete</h2>
              <p className="mt-2 text-sm text-muted-fg">
                You have completed every lesson. Take the final exam with 80%+ to unlock your official course completion certificate.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <ButtonLink href="/exam/final">
                  Take final exam <Trophy size={16} />
                </ButtonLink>
                <ButtonLink href="/certificate" variant="outline">
                  <Award size={15} className="mr-1 text-primary" /> Certificate
                </ButtonLink>
              </div>
            </>
          )}
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Target size={18} className="text-primary" />
            <h2 className="text-xl font-semibold">Weak areas</h2>
          </div>
          <p className="mt-1 text-sm text-muted-fg">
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
                      <p className="text-xs text-muted-fg">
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
            <p className="mt-4 text-sm text-muted-fg">
              Finish a quiz to see focused retake suggestions.
            </p>
          )}
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-primary" />
            <h2 className="text-xl font-semibold">Keep the momentum</h2>
          </div>
          <p className="mt-2 text-sm text-muted-fg">
            A small, consistent practice habit builds lasting fluency.
          </p>
          <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-bg-subtle p-3">
              <dt className="text-xs text-muted-fg">Lessons</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {completedLessons}
              </dd>
            </div>
            <div className="rounded-lg bg-bg-subtle p-3">
              <dt className="text-xs text-muted-fg">Exercises</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {passedExercises}
              </dd>
            </div>
            <div className="rounded-lg bg-bg-subtle p-3">
              <dt className="text-xs text-muted-fg">Streak</dt>
              <dd className="mt-1 font-semibold tabular-nums">
                {progress.streak}
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Recent quiz attempts</h2>
        {recentQuizzes.length ? (
          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="min-w-[650px] text-left text-sm">
                <thead className="bg-bg-subtle text-xs text-muted-fg">
                  <tr>
                    <th className="px-4 py-3 font-medium">Scope</th>
                    <th className="px-4 py-3 font-medium">Quiz</th>
                    <th className="px-4 py-3 font-medium">Score</th>
                    <th className="px-4 py-3 font-medium">Accuracy</th>
                    <th className="px-4 py-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentQuizzes.map((quiz) => (
                    <tr key={quiz.id} className="border-t border-border row-sweep">
                      <td className="px-4 py-3">
                        <Badge>{quiz.scope}</Badge>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {targetLabel(quiz.scope, quiz.targetId)}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {quiz.score}/{quiz.total}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {percent(quiz.score, quiz.total)}%
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-fg">
                        {formatDate(quiz.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <EmptyState
            title="No quiz attempts yet"
            body="Finish a lesson quiz and your recent results will appear here."
            action={
              <ButtonLink href="/quizzes" size="sm">
                Browse quizzes
              </ButtonLink>
            }
          />
        )}
      </section>
    </div>
  );
}
