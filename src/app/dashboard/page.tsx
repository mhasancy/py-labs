import { GuideLink } from "@/components/guide-link";
import { Suspense } from "react";
import { ActivityHeatmap } from "@/components/dashboard/activity-heatmap";
import { PHONE_RECOVERY_ENABLED } from "@/lib/recovery-channels";
import { RecentQuizAttempts } from "@/components/dashboard/recent-quiz-attempts";
import { DashboardSectionSkeleton } from "@/components/dashboard/section-skeleton";
import { FINAL_PASS_RATIO } from "@/lib/assessment-contract";
import { pathForLesson, pathForLessonQuiz, pathForModuleExam } from "@/lib/routes";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Award, Check, NotebookPen, Snowflake, Trophy, Users } from "lucide-react";
import Link from "@/components/link";
import { ButtonLink, Progress } from "@/components/ui";
import { Minimap, Pointer, StatStrip } from "@/components/run-it";
import { COURSES, STATS, courseModules, getLesson, getModule, isExerciseProgressId, moduleForLesson } from "@/content";
import { currentCourse, finalAttemptHref, finalAttemptLabel } from "@/lib/course-catalog";
import { finalTargetId } from "@/lib/courses";
import { CERTIFICATES_PATH, COURSES_PATH, LABS_PATH, QUIZZES_PATH, certificateHref, finalExamHref, moduleHref } from "@/lib/course-url";
import { DailyGoalForm } from "@/components/daily-goal-form";
import {
  BOARD_DEPTH,
  boardStanding,
  dailyGoalProgress,
  progressSnapshot,
  streakDetailsFor,
} from "@/db/queries/analytics";
import { freezeReadyText, weekdayName } from "@/lib/streak";
import { LevelMeter } from "@/components/xp/level-meter";
import { levelForXp } from "@/lib/xp/levels";
import { currentSeason } from "@/lib/xp/seasons";
import { reviewStats } from "@/db/queries/learning";
import { linkedProviders, listSecurityQuestions } from "@/db/queries/auth";
import { currentUser, signInPath } from "@/lib/session";
import { assignmentsForLearner, userInAnyClass, type LearnerAssignment } from "@/db/queries/classes";
import { userHasAnyFile } from "@/db/queries/files";
import { firstWeekChecklist, isFirstWeek } from "@/lib/first-week";
import { utcDay } from "@/lib/ai-budget";
import { dailyChallengeFor } from "@/lib/daily-challenge-target";
import { assignmentDone, formatDueDate, isOverdue } from "@/lib/class-assignment-status";
import { assignmentTarget, labTaskIds } from "@/lib/class-assignment-targets";
import type { ProgressSnapshot } from "@/lib/scoring";
import { chooseWarmUp, streakLine, warmUpText } from "@/lib/warm-up";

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

/** Streak freezes (WI-23): what one covered, then how many are ready. */
function StreakHint({ freezes, coveredDay }: { freezes: number; coveredDay: string | null }) {
  const ready = freezeReadyText(freezes);
  if (!coveredDay && !ready) return <>Consecutive active days</>;
  return (
    <span className="flex flex-col gap-0.5" data-testid="streak-freeze">
      {coveredDay ? <span>Your streak freeze covered {weekdayName(coveredDay)}.</span> : null}
      {ready ? (
        <span className="inline-flex items-center gap-1">
          <Snowflake aria-hidden="true" className="size-3.5 shrink-0 text-info-text" /> {ready}
        </span>
      ) : null}
    </span>
  );
}

/** Work due soon from the learner's classes (plan T8), marked from the snapshot this page already read. */
function ClassWork({ assignments, progress, today }: { assignments: LearnerAssignment[]; progress: ProgressSnapshot; today: string }) {
  const mine = {
    lessons: new Set(Object.entries(progress.lessons).filter(([, state]) => state.completed).map(([id]) => id)),
    quizzes: new Map(Object.entries(progress.quizzes).map(([key, best]) => [key, { best: best.best, total: best.total }])),
    labSolved: new Set(Object.entries(progress.exercises).filter(([, state]) => state.passed).map(([id]) => id)),
  };
  return (
    <section aria-labelledby="dashboard-class-work" className="space-y-3" data-testid="dashboard-class-work">
      <h2 id="dashboard-class-work" className="text-title">
        From your classes
      </h2>
      <ul className="divide-y divide-border-subtle border-y border-border-subtle">
        {assignments.map((assignment) => {
          const target = assignmentTarget(assignment.kind, assignment.targetId);
          const done = assignmentDone(assignment, mine, labTaskIds);
          const overdue = !done && isOverdue(assignment.dueOn, today);
          return (
            <li key={assignment.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
              <span className="min-w-0 text-item">
                <span className={done ? "text-success-text" : "text-muted-foreground"}>{done ? "Done: " : "To do: "}</span>
                {target ? (
                  <Link href={target.href} className="text-link">
                    {target.title}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">This item is no longer in the course</span>
                )}
              </span>
              <span className={overdue ? "text-sm text-danger-text" : "text-sm text-muted-foreground"}>
                <Link href={`/classes/${assignment.classId}`} className="text-link">
                  {assignment.className}
                </Link>
                {assignment.dueOn ? `, due ${formatDueDate(assignment.dueOn)}${overdue ? " (overdue)" : ""}` : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect(await signInPath("/dashboard"));

  const season = currentSeason();
  const today = utcDay();
  const challenge = dailyChallengeFor(today);
  const now = Date.now();
  // The two extra reads for the first-week checklist run only inside the first 14 days.
  const firstWeek = isFirstWeek(user.createdAt, now);
  const [progress, seasonStanding, dailyGoal, reviews, providers, securityQuestions, streakDetails, classWork, hasFile, inClass] = await Promise.all([
    progressSnapshot(user.id),
    boardStanding(user.id, { seasonId: season.id, courseId: null }),
    dailyGoalProgress(user.id, user.dailyGoal),
    reviewStats(user.id),
    linkedProviders(user.id),
    listSecurityQuestions(user.id),
    streakDetailsFor(user.id),
    assignmentsForLearner(user.id, today),
    firstWeek ? userHasAnyFile(user.id) : false,
    firstWeek ? userInAnyClass(user.id) : false,
  ]);
  const noRecoveryYet = !providers.includes("google") && !(PHONE_RECOVERY_ENABLED && user.phoneVerifiedAt) && securityQuestions.length < 2;
  const completedLessons = Object.values(progress.lessons).filter(
    (lesson) => lesson.completed,
  ).length;
  // Module Lab exercises only (lesson exercises and practice Labs), the set
  // STATS.exercises counts; Lab task rows share the table but are not in it.
  const passedExercises = Object.entries(progress.exercises).filter(
    ([id, exercise]) => exercise.passed && isExerciseProgressId(id),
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
    { label: "Lifetime XP", value: progress.xp.toLocaleString(), hint: `Level ${levelForXp(progress.xp)}` },
    {
      label: "Season rank",
      value: seasonStanding.rank ? `#${seasonStanding.rank.toLocaleString()}` : seasonStanding.toTop ? `Below #${BOARD_DEPTH}` : "-",
      hint: seasonStanding.rank
        ? `${season.year} Season ${season.index}, all courses`
        : seasonStanding.toTop
          ? `${seasonStanding.toTop.toLocaleString()} XP to reach the top ${BOARD_DEPTH}`
          : "Earn XP this season to rank",
    },
    { label: "Current streak", value: `${progress.streak} ${progress.streak === 1 ? "day" : "days"}`, hint: <StreakHint freezes={streakDetails.freezes} coveredDay={streakDetails.coveredDay} /> },
    { label: "Lessons complete", value: `${completedLessons}/${STATS.lessons}` },
    { label: "Practice completed", value: `${passedExercises}/${STATS.exercises}` },
    { label: "Quiz accuracy", value: `${quizAccuracy}%`, hint: "Best score for each quiz" },
  ];
  const checklist = firstWeekChecklist({
    createdAt: user.createdAt,
    now,
    progress,
    reviewTotal: reviews.total,
    hasFile,
    inClass,
    hrefs: {
      lesson: nextLesson ? pathForLesson(nextLesson.id) : COURSES_PATH,
      lab: LABS_PATH,
      quiz: QUIZZES_PATH,
      review: "/flashcards",
      file: "/playground",
      class: "/classes",
    },
  });
  const certificateReady = finalPassed && !nextLesson;
  const warmUp = chooseWarmUp({
    due: reviews.due,
    lessons: progress.lessons,
    nextLessonId: nextLesson?.id,
    lessonInfo: (id) => {
      const lesson = getLesson(id);
      const unit = moduleForLesson(id);
      return lesson && unit ? { title: lesson.title, href: pathForLesson(id), moduleId: unit.id, moduleTitle: unit.title } : undefined;
    },
  });
  const warmUpAction = warmUp.kind === "review" ? "Start review" : warmUp.kind === "lesson" ? "Resume lesson" : "Open flashcards";
  // Someone who has done nothing yet is not welcomed back, and has nothing to continue.
  const isNew = progress.xp === 0 && Object.keys(progress.lessons).length === 0 && Object.keys(progress.quizzes).length === 0;

  return (
    <div className="page-stack">
      <div className="space-y-group">
      <section aria-labelledby="dashboard-title" className="space-y-block">
        <div className="frame gap-y-3 lg:items-baseline">
          <div className="lg:col-span-8">
            <h1 id="dashboard-title" className="text-page">
              {isNew ? `Welcome, ${user.name}` : `Welcome back, ${user.name}`}
            </h1>
            <p className="mt-3">
              <GuideLink id="dashboard" label="How the dashboard works" />
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/notes" variant="outline" size="sm" data-testid="link-header-notes">
                <NotebookPen aria-hidden="true" /> Your notes
              </ButtonLink>
              <ButtonLink href={CERTIFICATES_PATH} variant="outline" size="sm" data-testid="link-header-certificate">
                <Award aria-hidden="true" /> {certificateReady ? "View certificate" : "Certificate"}
              </ButtonLink>
              <ButtonLink href="/leaderboard" variant="outline" size="sm" data-testid="link-header-leaderboard">
                <Trophy aria-hidden="true" /> Season board
              </ButtonLink>
              <ButtonLink href="/classes" variant="outline" size="sm" data-testid="link-header-classes">
                <Users aria-hidden="true" /> Classes
              </ButtonLink>
            </div>
          </div>
          <Link href="/xp" className="row-link block rounded-md hover:bg-muted lg:col-span-4" data-testid="dashboard-level">
            <span className="sr-only">Your level, see XP and level: </span>
            <LevelMeter xp={progress.xp} />
          </Link>
        </div>

        {noRecoveryYet ? (
          <p
            role="status"
            className="flex flex-wrap items-baseline gap-x-3 rounded-md border border-warning-border bg-warning-subtle px-4 py-2 text-base"
            data-testid="text-no-recovery"
          >
            <span>No recovery method configured yet: if you forget your password, nobody can let you back in.</span>
            <Link href="/account#account-recovery" className="text-link font-semibold">
              Set one up
            </Link>
          </p>
        ) : null}

        {/* The one bold thing on the page: what to do next. */}
        <div className="field frame gap-y-group rounded-lg p-block sm:p-group lg:items-center lg:gap-x-section" data-testid="dashboard-next">
          <div className="lg:col-span-8">
            {nextLesson ? (
              <>
                <p className="text-base font-semibold">
                  {isNew ? "Start here" : "Continue learning"}, {nextLesson.minutes} min
                </p>
                <h2 className="mt-1 text-page">{nextLesson.title}</h2>
                <p className="mt-2 max-w-2xl text-base lg:line-clamp-2">{nextLesson.summary}</p>
                <ButtonLink href={pathForLesson(nextLesson.id)} variant="inverse" className="mt-block">
                  <Pointer /> {isNew ? "Start your first lesson" : "Continue lesson"}
                </ButtonLink>
              </>
            ) : finalPassed ? (
              <>
                <h2 className="text-title">Course and exam complete</h2>
                <p className="max-w-2xl text-base">
                  You completed all {courseLessons.length} lessons of {course.name} and passed its final exam. Your certificate is ready.
                </p>
                <ButtonLink href={certificateHref(course.id)} variant="inverse" className="mt-block" data-testid="button-dashboard-certificate">
                  <Award aria-hidden="true" /> View certificate
                </ButtonLink>
              </>
            ) : (
              <>
                <h2 className="text-title">Course complete</h2>
                <p className="max-w-2xl text-base">
                  You have completed every lesson of {course.name}. Score 80% or more on its final exam to earn the course certificate.
                </p>
                <ButtonLink href={finalExamHref(course.id)} variant="inverse" className="mt-block">
                  <Pointer /> Take final exam
                </ButtonLink>
              </>
            )}
          </div>
          <div className="lg:col-span-4">
            <p className="mb-3 text-sm">
              {course.name}, {courseLessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length} of {courseLessons.length} lessons
            </p>
            <Minimap
              nextId={nextLesson?.id}
              modules={courseModules(course.id).map((unit) => ({
                id: unit.id,
                title: unit.title,
                lessons: unit.lessons.map((lesson) => ({
                  id: lesson.id,
                  title: lesson.title,
                  done: Boolean(progress.lessons[lesson.id]?.completed),
                })),
              }))}
              className="max-w-56"
            />
          </div>
        </div>

        {checklist ? (
          <section aria-labelledby="dashboard-first-week" className="space-y-2" data-testid="dashboard-first-week">
            <h2 id="dashboard-first-week" className="text-subtitle">
              Your first week
            </h2>
            <ul className="divide-y divide-border-subtle border-y border-border-subtle">
              {checklist.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="row-link flex items-center gap-3 py-3 hover:bg-muted" data-testid={`first-week-${item.id}`}>
                    {item.done ? (
                      <Check aria-hidden="true" className="size-4 shrink-0 text-success-text" />
                    ) : (
                      <span aria-hidden="true" className="size-4 shrink-0 rounded-full border border-border" />
                    )}
                    <span className={item.done ? "text-base text-muted-foreground" : "text-base"}>
                      {item.label}
                      <span className="sr-only">{item.done ? ", done" : ", not done yet"}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {challenge ? (
          <section aria-labelledby="dashboard-challenge" className="space-y-2" data-testid="dashboard-challenge">
            <h2 id="dashboard-challenge" className="text-subtitle">
              Today’s challenge
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-x-column gap-y-2">
              <p className="text-base text-muted-foreground" data-testid="text-daily-challenge">
                {challenge.kindLabel}, {challenge.lessonTitle}
              </p>
              {progress.exercises[challenge.progressId]?.passed ? (
                <span className="text-base font-semibold text-success-text">Done today</span>
              ) : (
                <ButtonLink href={challenge.href} variant="outline" className="shrink-0">
                  <Pointer className="text-primary-text" /> Try today’s challenge
                </ButtonLink>
              )}
            </div>
          </section>
        ) : null}
      </section>

      <section className="grid gap-x-column gap-y-group md:grid-cols-2 lg:grid-cols-3" aria-label="Today">
        {/* One short thing to do today. A learner with nothing yet is pointed at the first lesson above instead. */}
        {isNew ? null : (
          <article className="border-t-2 border-foreground pt-4 md:col-span-2 lg:col-span-3" data-testid="card-warm-up" data-kind={warmUp.kind}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-column gap-y-2">
              <div className="min-w-0">
                <h2 className="text-subtitle">Today’s warm-up</h2>
                <p className="text-base">{warmUpText(warmUp)}</p>
                <p className="text-sm text-muted-foreground" data-testid="text-warm-up-streak">{streakLine(progress.streak)}</p>
              </div>
              <ButtonLink href={warmUp.href} variant="outline" className="shrink-0">
                <Pointer className="text-primary-text" /> {warmUpAction}
              </ButtonLink>
            </div>
          </article>
        )}
        <article className="border-t-2 border-foreground pt-4" data-testid="card-daily-goal">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-subtitle">Daily goal</h2>
            <p className="text-figure tabular-nums">
              {dailyGoal.done}/{dailyGoal.goal}
            </p>
          </div>
          <p className="text-base text-muted-foreground">
            {dailyGoal.met ? "You have reached today’s goal." : "Activities completed today."}
          </p>
          <Progress value={dailyGoal.pct} label="Daily goal progress" className="mt-2" />
          <div className="mt-3">
            <DailyGoalForm initialGoal={dailyGoal.goal} compact />
          </div>
        </article>

        <article className="border-t-2 border-foreground pt-4" data-testid="card-review-due">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-subtitle">Due for review</h2>
            {reviews.due ? <p className="text-figure tabular-nums">{reviews.due}</p> : null}
          </div>
          {reviews.due ? (
            <>
              <p className="text-base text-muted-foreground">
                {reviews.due === 1 ? "One card is" : `${reviews.due} cards are`} ready for a quick recall session.
              </p>
              <ButtonLink href="/review" variant="outline" className="mt-4">
                <Pointer className="text-primary-text" /> Review now
              </ButtonLink>
            </>
          ) : (
            <>
              <p className="mt-2 text-base text-muted-foreground">
                {reviews.total
                  ? "Nothing is due right now. Your next cards will appear here when they are ready."
                  : "Missed quiz and exam questions become review cards here."}
              </p>
              <p className="mt-3 text-base font-semibold">
                {reviews.mastered} mastered of {reviews.total} saved cards
              </p>
            </>
          )}
        </article>

        <article className="border-t-2 border-foreground pt-4" data-testid="card-weak-areas">
          <h2 className="text-subtitle">Weak areas</h2>
          {weakAreas.length ? (
            <ul className="mt-1 divide-y divide-border-subtle">
              {weakAreas.map((area) => {
                const href =
                  area.scope === "lesson"
                    ? pathForLessonQuiz(area.targetId)
                    : area.scope === "module"
                      ? pathForModuleExam(area.targetId)
                      : finalAttemptHref(area.targetId);
                return (
                  <li key={area.key} className="flex items-center gap-3 py-1">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-medium" title={targetLabel(area.scope, area.targetId)}>{targetLabel(area.scope, area.targetId)}</p>
                      <p className="text-sm tabular-nums text-muted-foreground">
                        Best {area.best}/{area.total}, {area.accuracy}%
                      </p>
                    </div>
                    <ButtonLink href={href} size="sm" variant="outline" className="shrink-0">
                      Retake
                    </ButtonLink>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-base text-muted-foreground">Finish a quiz to see which ones are worth another try.</p>
          )}
        </article>
      </section>

      </div>

      <StatStrip label="Learning statistics" stats={stats} />

      {classWork.length ? <ClassWork assignments={classWork} progress={progress} today={today} /> : null}

      <section aria-labelledby="dashboard-modules">
        <h2 id="dashboard-modules" className="text-title">
          Progress by module
        </h2>
        <div className="mt-4 grid gap-x-column gap-y-group lg:grid-cols-3">
          {COURSES.map((item, index) => (
            <div key={item.id} data-course-tone={index + 1}>
              <h3 className="border-t-4 border-(--mm-ink) pt-4 pb-2 text-subtitle">{item.name}</h3>
              <ul>
                {courseModules(item.id).map((courseModule) => {
                  const complete = courseModule.lessons.filter((lesson) => progress.lessons[lesson.id]?.completed).length;
                  return (
                    <li key={courseModule.id} className="border-t border-border-subtle">
                      <Link
                        href={moduleHref(item.id, courseModule.id)}
                        className="row-link grid min-h-13 grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-4 py-2 hover:bg-muted"
                      >
                        <Minimap
                          heads={false}
                          nextId={nextLesson?.id}
                          modules={[
                            {
                              id: courseModule.id,
                              title: courseModule.title,
                              lessons: courseModule.lessons.map((lesson) => ({
                                id: lesson.id,
                                title: lesson.title,
                                done: Boolean(progress.lessons[lesson.id]?.completed),
                              })),
                            },
                          ]}
                          label={`${courseModule.title}: ${complete} of ${courseModule.lessons.length} lessons complete`}
                        />
                        <span className="text-base font-medium">{courseModule.title}</span>
                        <span className="text-sm tabular-nums text-muted-foreground">
                          {complete}/{courseModule.lessons.length}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <Suspense fallback={<DashboardSectionSkeleton title="Learning activity" />}>
        <ActivityHeatmap userId={user.id} createdAt={user.createdAt} />
      </Suspense>

      <Suspense fallback={<DashboardSectionSkeleton title="Recent quiz attempts" />}>
        <RecentQuizAttempts userId={user.id} />
      </Suspense>

    </div>
  );
}
