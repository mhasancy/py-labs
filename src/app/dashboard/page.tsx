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
import Link from "next/link";
import { Badge, ButtonLink, Progress } from "@/components/ui";
import { Eyebrow } from "@/components/run-it";
import { MODULES, STATS, courseModules, getLesson, getModule } from "@/content";
import { currentCourse, finalAttemptHref, finalAttemptLabel } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { certificateHref, finalExamHref } from "@/lib/course-url";
import { DailyGoalForm } from "@/components/daily-goal-form";
import {
  dailyGoalProgress,
  progressSnapshot,
  seasonRankForUser,
} from "@/db/queries/analytics";
import { LevelMeter } from "@/components/xp/level-meter";
import { levelForXp } from "@/lib/xp/levels";
import { currentSeason } from "@/lib/xp/seasons";
import { reviewStats } from "@/db/queries/learning";
import { getActiveSessionsForUser } from "@/db/queries/sessions";
import { currentUser, currentSessionToken, signInPath } from "@/lib/session";
import { ActiveSessionsCard } from "@/components/active-sessions-card";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your PyLabs learning progress.",
};

const percent = (part: number, total: number) =>
  total ? Math.round((part / total) * 100) : 0;
function targetLabel(scope: string, targetId: string) {
  if (scope === "final") return finalAttemptLabel(targetId);
  return scope === "module"
    ? (getModule(targetId)?.title ?? targetId)
    : (getLesson(targetId)?.title ?? targetId);
}

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/dashboard"));

  const currentToken = await currentSessionToken();
  const season = currentSeason();
  const [progress, seasonRank, dailyGoal, reviews, activeSessions] = await Promise.all([
    progressSnapshot(user.id),
    seasonRankForUser(user.id, { seasonId: season.id, courseId: null }),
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
  // The course in progress: its next lesson, final exam and certificate.
  const course = currentCourse(progress);
  const courseLessons = courseModules(course.id).flatMap((courseModule) => courseModule.lessons);
  const nextLesson = courseLessons.find(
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

  const finalExam = progress.quizzes[`final:${finalTargetId(course)}`];
  const finalPassed = Boolean(finalExam && finalExam.best / finalExam.total >= FINAL_PASS_RATIO);

  const stats = [
    { label: "Lifetime XP", value: progress.xp.toLocaleString(), hint: `Level ${levelForXp(progress.xp)}, from lessons and server-marked quizzes and exams` },
    {
      label: "Season rank",
      value: seasonRank ? `#${seasonRank.toLocaleString()}` : "-",
      hint: seasonRank ? `${season.year} Season ${season.index}, all courses` : "Earn XP this season to rank",
    },
    { label: "Current streak", value: `${progress.streak} days`, hint: "Consecutive active days" },
    { label: "Lessons complete", value: `${completedLessons}/${STATS.lessons}` },
    { label: "Practice completed", value: `${passedExercises}/${STATS.exercises}` },
    { label: "Quiz accuracy", value: `${quizAccuracy}%`, hint: "Best score for each quiz" },
  ];
  const certificateReady = finalPassed && !nextLesson;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <section aria-labelledby="dashboard-title" className="studio-header grid gap-8 rounded-xl border border-border bg-card p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-12 lg:p-10">
        <div className="space-y-4 lg:col-span-6">
          <Eyebrow>Your learning space</Eyebrow>
          <h1 id="dashboard-title" className="text-3xl font-bold leading-snug tracking-tight sm:text-4xl">
            {`Welcome back, ${user.name}.`}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">A clear view of your progress through the course.</p>
          <Link href="/xp" className="block max-w-md rounded-xl border border-border bg-background p-4 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border" data-testid="dashboard-level">
            <span className="sr-only">Your level, see XP and level: </span>
            <LevelMeter xp={progress.xp} />
          </Link>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/certificate" variant="outline" className="press rounded-full" data-testid="link-header-certificate">
              <Award size={15} className="text-highlight-text" aria-hidden="true" />
              {certificateReady ? "View Certificate" : "Certificate"}
            </ButtonLink>
            <ButtonLink href="/leaderboard" variant="ghost" className="press rounded-full" data-testid="link-header-leaderboard">
              <Trophy size={15} aria-hidden="true" /> Season board
            </ButtonLink>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-primary-border bg-popover shadow-card lg:col-span-6" data-testid="dashboard-next">
          <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
            <span className="font-mono text-muted-foreground">up next</span>
            {nextLesson ? <span className="font-mono text-muted-foreground">{nextLesson.minutes} min</span> : null}
          </p>
          <div className="space-y-3 p-5">
            {nextLesson ? (
              <>
                <Badge tone="primary">Continue learning</Badge>
                <h2 className="text-xl font-semibold leading-snug">{nextLesson.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{nextLesson.summary}</p>
                <ButtonLink href={lessonHref(nextLesson.id)} className="press rounded-full">
                  Continue lesson <ArrowRight size={16} aria-hidden="true" />
                </ButtonLink>
              </>
            ) : finalPassed ? (
              <>
                <Award size={28} className="text-highlight-text" aria-hidden="true" />
                <h2 className="text-xl font-semibold">Course &amp; Exam Complete!</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Congratulations! You completed all {courseLessons.length} lessons of {course.name} and passed its final exam. Your certificate is ready.
                </p>
                <ButtonLink href={certificateHref(course.id)} className="press rounded-full" data-testid="button-dashboard-certificate">
                  View Certificate <Award size={16} aria-hidden="true" />
                </ButtonLink>
              </>
            ) : (
              <>
                <CheckCircle2 size={28} className="text-success-text" aria-hidden="true" />
                <h2 className="text-xl font-semibold">Course complete</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  You have completed every lesson of {course.name}. Take its final exam with 80%+ to earn the course certificate.
                </p>
                <ButtonLink href={finalExamHref(course.id)} className="press rounded-full">
                  Take final exam <Trophy size={16} aria-hidden="true" />
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 xl:grid-cols-6" aria-label="Learning statistics">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-background p-4">
            <dt className="text-xs text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 font-mono text-xl font-medium tabular-nums text-primary-text">{stat.value}</dd>
            {stat.hint ? <dd className="mt-1 text-2xs leading-snug text-muted-foreground">{stat.hint}</dd> : null}
          </div>
        ))}
      </dl>

      <Suspense fallback={<DashboardSectionSkeleton title="Learning activity" />}>
        <ActivityHeatmap userId={user.id} createdAt={user.createdAt} />
      </Suspense>

      <section className="grid gap-5 lg:grid-cols-3" aria-label="Today">
        <article className="rounded-xl border border-border bg-card p-5 sm:p-6" data-testid="card-daily-goal">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Target size={18} className="text-primary-text" aria-hidden="true" /> Daily goal
          </h2>
          <div className="mt-4 flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-3xl font-medium tabular-nums">
                {dailyGoal.done}/{dailyGoal.goal}
                <span className="ml-2 font-sans text-base font-normal text-muted-foreground">activities</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {dailyGoal.met ? "You have reached today’s goal." : "Activities completed today."}
              </p>
            </div>
            <Badge tone={dailyGoal.met ? "good" : "primary"}>{dailyGoal.met ? "Met" : "In progress"}</Badge>
          </div>
          <Progress value={dailyGoal.pct} label="Daily goal progress" className="mt-4" />
          <div className="mt-5 border-t border-border-subtle pt-4">
            <DailyGoalForm initialGoal={dailyGoal.goal} compact />
          </div>
        </article>

        <article className="rounded-xl border border-border bg-card p-5 sm:p-6" data-testid="card-review-due">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <RotateCcw size={18} className="text-primary-text" aria-hidden="true" /> Due for review
          </h2>
          {reviews.due ? (
            <>
              <p className="mt-4 font-mono text-3xl font-medium tabular-nums">{reviews.due}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {reviews.due === 1 ? "card is ready" : "cards are ready"} for a quick recall session.
              </p>
              <ButtonLink href="/review" size="sm" className="press mt-5 rounded-full">
                Review now <ArrowRight size={16} aria-hidden="true" />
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
        </article>

        <article className="rounded-xl border border-border bg-card p-5 sm:p-6" data-testid="card-weak-areas">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <TrendingDown size={18} className="text-primary-text" aria-hidden="true" /> Weak areas
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Your lowest best scores are the best places to revisit.</p>
          {weakAreas.length ? (
            <ul className="mt-3 divide-y divide-border-subtle">
              {weakAreas.map((area) => {
                const href =
                  area.scope === "lesson"
                    ? `/quiz/${area.targetId}`
                    : area.scope === "module"
                      ? `/exam/module/${area.targetId}`
                      : finalAttemptHref(area.targetId);
                return (
                  <li key={area.key} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{targetLabel(area.scope, area.targetId)}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        Best {area.best}/{area.total} · {area.accuracy}%
                      </p>
                    </div>
                    <ButtonLink href={href} size="sm" variant="outline" className="press shrink-0 rounded-full">
                      Retake
                    </ButtonLink>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Finish a quiz to see focused retake suggestions.</p>
          )}
        </article>
      </section>

      <section aria-labelledby="dashboard-modules" className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div>
          <h2 id="dashboard-modules" className="flex items-center gap-2 text-lg font-semibold">
            <Layers size={18} className="text-primary-text" aria-hidden="true" /> Progress by module
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Every completed lesson moves the course forward. One tile per lesson.</p>
        </div>
        <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {MODULES.map((courseModule) => {
            const complete = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
            return (
              <li key={courseModule.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="min-w-0 truncate text-sm font-medium">
                    <Link href={`/module/${courseModule.id}`} className="hover:text-primary-text">
                      {courseModule.title}
                    </Link>
                  </h3>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                    {complete}/{courseModule.lessons.length}
                  </span>
                </div>
                <div className="flex gap-1" role="img" aria-label={`${courseModule.title}: ${complete} of ${courseModule.lessons.length} lessons complete`}>
                  {courseModule.lessons.map((lesson) => (
                    <span
                      key={lesson.id}
                      title={lesson.title}
                      className={
                        progress.lessons[lesson.id]?.completed
                          ? "h-2 flex-1 rounded-full bg-primary"
                          : "h-2 flex-1 rounded-full bg-muted"
                      }
                    />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <ActiveSessionsCard sessions={activeSessions} />

      <Suspense fallback={<DashboardSectionSkeleton title="Recent quiz attempts" />}>
        <RecentQuizAttempts userId={user.id} />
      </Suspense>
    </div>
  );
}
