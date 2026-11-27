import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Award,
  CheckCircle2,
  Code2,
  HardDrive,
  History,
  KeyRound,
  Layers,
  RotateCcw,
  ShieldAlert,
  Target,
} from "lucide-react";
import { AdminFileActions } from "@/components/admin-file-actions";
import { AdminUserActions } from "@/components/admin-user-actions";
import { AdminLeaderboardToggle } from "@/components/admin-leaderboard-toggle";
import { UserHandle } from "@/components/user-handle";
import { Crumbs } from "@/components/crumbs";
import {
  Badge,
  ButtonLink,
  Card,
  Progress,
} from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { STATS, getLesson, getModule } from "@/content";
import { ACHIEVEMENT_BY_CODE } from "@/lib/achievements";
import { adminLearnerProfile } from "@/db/queries/admin";
import { activityHeatmap } from "@/db/queries/analytics";
import { requireAdmin } from "@/lib/session";
import { formatBytes } from "@/lib/storage";
import { ClientDate } from "@/components/client-date";
import { isPlaceholderEmail } from "@/lib/scoring";
import { formatDateTime } from "@/lib/date";

export const metadata: Metadata = {
  title: "Learner detail",
  description: "Inspect one learner's progress, files and account access.",
};

const percent = (part: number, total: number) =>
  total ? Math.round((part / total) * 100) : 0;
const dateLabel = (stamp: number | null | undefined) => formatDateTime(stamp);
const targetLabel = (scope: string, targetId: string) =>
  scope === "final"
    ? "Final exam"
    : scope === "module"
      ? (getModule(targetId)?.title ?? targetId)
      : (getLesson(targetId)?.title ?? targetId);

export default async function AdminLearnerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(`/signin?next=/admin/users/${id}`);
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-6 text-center">
          <ShieldAlert size={30} className="mx-auto text-warning-text" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This console is only available to administrators.
          </p>
        </Card>
      </div>
    );
  }
  const userId = Number(id);
  if (!Number.isInteger(userId)) notFound();
  const profile = await adminLearnerProfile(userId);
  if (!profile) notFound();

  const { user, snapshot } = profile;
  const lessonsCompleted = Object.values(snapshot.lessons).filter(
    (lesson) => lesson.completed,
  ).length;
  const exercisesPassed = Object.values(snapshot.exercises).filter(
    (exercise) => exercise.passed,
  ).length;
  const quizzes = Object.values(snapshot.quizzes);
  const quizTotals = quizzes.reduce(
    (all, quiz) => ({
      score: all.score + quiz.best,
      total: all.total + quiz.total,
    }),
    { score: 0, total: 0 },
  );
  const averageScore = percent(quizTotals.score, quizTotals.total);
  const active = user.active === 1;
  const signInMethods = [
    ...(profile.hasPassword ? ["Password"] : []),
    ...profile.providers.map(
      (provider) => provider.charAt(0).toUpperCase() + provider.slice(1),
    ),
  ];
  const earnedAchievements = profile.achievements.map((row) => ({
    code: row.code,
    title: ACHIEVEMENT_BY_CODE.get(row.code)?.title ?? row.code,
    earnedAt: row.earnedAt,
  }));

  const HEATMAP_ROWS = 5;
  const HEATMAP_DAYS = 120;
  const created = new Date(user.createdAt);
  const startMs = Date.UTC(
    created.getUTCFullYear(),
    created.getUTCMonth(),
    created.getUTCDate(),
  );
  const heatmap = await activityHeatmap(user.id, HEATMAP_DAYS, startMs);
  const heatmapColumns = Math.ceil(heatmap.length / HEATMAP_ROWS);

  return (
    <div className="w-full space-y-8">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learners", href: "/admin/learners" },
          { label: user.name },
        ]}
      />
      <PageHero
        id="admin-user-title"
        size="compact"
        eyebrow="Learner detail"
        title={user.name}
        lede={
          <div className="flex flex-wrap items-center gap-2">
            <UserHandle username={user.username} email={user.email} size="sm" />
            {user.username && user.email ? (
              isPlaceholderEmail(user.email) ? (
                <span className="font-sans text-xs text-foreground">
                  {user.username}@mahadi.net
                </span>
              ) : (
                <span className="font-sans text-xs text-foreground">{user.email}</span>
              )
            ) : null}
          </div>
        }
        actions={
          <>
            <ButtonLink href="/admin" variant="outline" className="press rounded-full" data-testid="link-admin">
              <ArrowLeft size={16} />
              Admin console
            </ButtonLink>
          </>
        }
      />

      {/* Identity Card */}
      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-user-identity">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={user.role === "admin" ? "primary" : "neutral"} className="px-2.5 py-0.5 font-medium">
              {user.role}
            </Badge>
            <Badge tone={active ? "good" : "bad"} className="px-2.5 py-0.5 font-medium">
              {active ? "Active" : "Banned"}
            </Badge>
            <AdminLeaderboardToggle
              userId={user.id}
              initialIncluded={profile.showOnLeaderboard}
              xp={profile.snapshot.xp}
              userName={user.name}
              size="sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="font-medium text-foreground">Joined:</span>
              <ClientDate stamp={user.createdAt} />
            </span>
            <span className="flex items-center gap-1.5">
              <span className="font-medium text-foreground">Last seen:</span>
              <ClientDate stamp={user.lastSeenAt} />
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-muted p-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Sign-in methods
            </p>
            <p className="mt-1 font-semibold text-foreground">
              {signInMethods.length ? signInMethods.join(", ") : "None linked"}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Notes written
            </p>
            <p className="mt-1 font-semibold tabular-nums text-foreground">
              {profile.notes}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted p-3.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Bookmarks
            </p>
            <p className="mt-1 font-semibold tabular-nums text-foreground">
              {profile.bookmarks}
            </p>
          </div>
        </div>
      </Card>

      {/* Learning statistics, as on the dashboard */}
      <StatStrip
        label="Learner statistics"
        className="sm:grid-cols-3 xl:grid-cols-6"
        stats={[
          {
            label: "Total XP",
            value: snapshot.xp.toLocaleString(),
            hint: "Earned from lesson participation and quizzes",
          },
          {
            label: "Current streak",
            value: `${snapshot.streak} ${snapshot.streak === 1 ? "day" : "days"}`,
            hint: "Consecutive active learning days",
          },
          {
            label: "Lessons complete",
            value: `${lessonsCompleted}/${STATS.lessons}`,
            hint: `${percent(lessonsCompleted, STATS.lessons)}% curriculum progress`,
          },
          {
            label: "Exercises passed",
            value: `${exercisesPassed}/${STATS.exercises}`,
            hint: `${percent(exercisesPassed, STATS.exercises)}% practice completion`,
          },
          {
            label: "Quizzes taken",
            value: quizzes.length.toLocaleString(),
            hint: "Server-scored assessments",
          },
          {
            label: "Average score",
            value: `${averageScore}%`,
            hint: "Overall accuracy across all quizzes",
          },
        ]}
      />

      {/* 1. Learning activity Heatmap: Match Users Dashboard */}
      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-heatmap">
        <div className="flex items-center gap-2">
          <Activity size={18} className="text-primary-text" />
          <h2 className="text-lg font-semibold tracking-tight">Learning activity</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Completed lessons, saved coding practice, and finished quizzes over
          your first 120 days, starting the day you joined.
        </p>
        <div className="mt-5 w-full overflow-x-auto">
          <div
            className="grid w-full gap-1 sm:gap-1.5"
            style={{
              gridTemplateColumns: `repeat(${heatmapColumns}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${HEATMAP_ROWS}, minmax(0, 1fr))`,
              gridAutoFlow: "row",
            }}
            role="list"
            aria-label="Learning activity heatmap"
          >
            {heatmap.map((day, index) => {
              const intensity =
                day.count === 0
                  ? "bg-muted"
                  : day.count === 1
                    ? "bg-primary-subtle"
                    : day.count === 2
                      ? "bg-primary"
                      : day.count === 3
                        ? "bg-primary"
                        : "bg-primary";
              const activityLabel = `${day.day}: ${day.count} ${
                day.count === 1 ? "activity" : "activities"
              }`;
              return (
                <div
                  key={day.day}
                  role="listitem"
                  className={`aspect-square rounded-sm heatmap-pop ${intensity}`}
                  title={activityLabel}
                  aria-label={activityLabel}
                  data-testid={`admin-heatmap-cell-${day.day}`}
                  style={{ animationDelay: `${Math.min(index * 4, 400)}ms` }}
                />
              );
            })}
          </div>
        </div>
        <div className="mt-3 flex w-full items-center justify-end gap-1 text-xs text-muted-foreground">
          <span>Less</span>
          <span className="h-3 w-3 rounded-sm bg-muted" />
          <span className="h-3 w-3 rounded-sm bg-primary-subtle" />
          <span className="h-3 w-3 rounded-sm bg-primary" />
          <span className="h-3 w-3 rounded-sm bg-primary" />
          <span className="h-3 w-3 rounded-sm bg-primary" />
          <span>More</span>
        </div>
      </Card>

      {/* Progress by module + Daily goal & Review queue */}
      <section className="grid gap-6 xl:grid-cols-[65fr_35fr] xl:items-stretch">
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Layers size={18} className="text-primary-text" />
            <h2 className="text-lg font-semibold tracking-tight">Module progress</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Completed lessons across all curriculum modules.
          </p>
          <div className="mt-5 space-y-4">
            {profile.modules.map((courseModule) => (
              <div
                key={courseModule.id}
                data-testid={`admin-module-${courseModule.id}`}
                className="space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-sm font-medium">
                    {courseModule.title}
                  </span>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                    {courseModule.done}/{courseModule.total} lessons ({courseModule.pct}%)
                  </span>
                </div>
                <Progress
                  value={courseModule.pct}
                  label={`${courseModule.title} progress`}
                />
              </div>
            ))}
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          {/* Daily Goal */}
          <Card className="min-w-0 p-5 sm:p-6" data-testid="card-daily-goal">
            <div className="flex items-center gap-2">
              <Target size={18} className="text-primary-text" />
              <h2 className="text-lg font-semibold tracking-tight">Daily goal</h2>
            </div>
            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-3xl font-semibold tabular-nums">
                  {profile.dailyGoal.done}/{profile.dailyGoal.goal}
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    activities
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {profile.dailyGoal.met
                    ? "Today's goal is met."
                    : "Activities completed today."}
                </p>
              </div>
              <Badge tone={profile.dailyGoal.met ? "good" : "primary"}>
                {profile.dailyGoal.met ? "Met" : "In progress"}
              </Badge>
            </div>
            <Progress
              className="mt-4"
              value={profile.dailyGoal.pct}
              label="Daily goal progress"
            />
          </Card>

          {/* Review Queue */}
          <Card className="min-w-0 flex-1 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw size={18} className="text-primary-text" />
                <h2 className="text-lg font-semibold tracking-tight">Review queue</h2>
              </div>
              <Badge tone={profile.review.due > 0 ? "warn" : "good"}>
                {profile.review.due > 0 ? `${profile.review.due} due` : "Up to date"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Active recall cards for retention.
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-xl border border-border bg-muted p-2.5">
                <dt className="text-xs text-muted-foreground">Tracked</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums">{profile.review.total}</dd>
              </div>
              <div className="rounded-xl border border-border bg-muted p-2.5">
                <dt className="text-xs text-muted-foreground">Due now</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-warning-text">{profile.review.due}</dd>
              </div>
              <div className="rounded-xl border border-border bg-muted p-2.5">
                <dt className="text-xs text-muted-foreground">Mastered</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-success-text">{profile.review.mastered}</dd>
              </div>
              <div className="rounded-xl border border-border bg-muted p-2.5">
                <dt className="text-xs text-muted-foreground">Cleared</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums">{profile.review.reviewsCleared}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              {profile.review.nextDueAt
                ? `Next card due ${dateLabel(profile.review.nextDueAt)}.`
                : "No card is scheduled ahead."}
            </p>
          </Card>
        </div>
      </section>

      {/* Achievements Card */}
      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-primary-text" />
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Achievements</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Milestones unlocked throughout the learning journey.
              </p>
            </div>
          </div>
          <Badge tone={earnedAchievements.length ? "good" : "neutral"}>
            {earnedAchievements.length} earned
          </Badge>
        </div>
        {earnedAchievements.length ? (
          <ul className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" role="list">
            {earnedAchievements.map((achievement) => (
              <li
                key={achievement.code}
                className="flex items-center justify-between rounded-xl border border-border bg-muted px-3.5 py-2.5 text-xs"
                title={`Earned ${dateLabel(achievement.earnedAt)}`}
              >
                <div className="flex items-center gap-2 font-medium text-foreground min-w-0">
                  <CheckCircle2 size={15} className="text-success-text shrink-0" />
                  <span className="truncate">{achievement.title}</span>
                </div>
                <span className="shrink-0 text-2xs text-muted-foreground ml-2">
                  <ClientDate stamp={achievement.earnedAt} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No achievements earned yet.
          </p>
        )}
      </Card>

      {/* 3. Recent quiz attempts: Placed in one column with content inside the item in two columns */}
      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <History size={18} className="text-primary-text" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Recent quiz attempts</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              The last 20 finished quizzes and exams.
            </p>
          </div>
        </div>

        {profile.quizAttempts.length ? (
          <ul className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3" role="list">
            {profile.quizAttempts.map((attempt) => {
              const acc = percent(attempt.score, attempt.total);
              return (
                <li
                  key={attempt.id}
                  data-testid={`row-admin-quiz-${attempt.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-3.5 py-2.5 transition-colors hover:bg-muted"
                >
                  <div className="flex min-w-0 items-center gap-2 truncate">
                    <Badge tone="neutral" className="shrink-0 text-xs">
                      {attempt.scope === "final"
                        ? "Final"
                        : attempt.scope === "module"
                          ? "Module"
                          : "Lesson"}
                    </Badge>
                    <span className="truncate text-sm font-semibold text-foreground">
                      {targetLabel(attempt.scope, attempt.targetId)}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 text-xs">
                    <span className="font-medium tabular-nums text-foreground">
                      {attempt.score}/{attempt.total}
                    </span>
                    <Badge
                      tone={acc >= 80 ? "good" : "neutral"}
                      className="text-xs"
                    >
                      {acc}%
                    </Badge>
                    <span className="whitespace-nowrap text-muted-foreground">
                      {dateLabel(attempt.createdAt)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">No quiz attempts yet.</p>
        )}
      </Card>

      {/* 4. Recent exercise attempts: Placed in one column below, with content inside the item in two columns */}
      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <Code2 size={18} className="text-primary-text" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Recent exercise attempts</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              The last 20 submitted code challenges.
            </p>
          </div>
        </div>

        {profile.exerciseAttempts.length ? (
          <ul className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3" role="list">
            {profile.exerciseAttempts.map((attempt) => (
              <li
                key={attempt.id}
                data-testid={`row-admin-exercise-${attempt.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-3.5 py-2.5 transition-colors hover:bg-muted"
              >
                <div className="flex min-w-0 items-center gap-2 truncate">
                  <Badge
                    tone={attempt.passed === 1 ? "good" : "bad"}
                    className="shrink-0 text-xs font-semibold"
                  >
                    {attempt.passed === 1 ? "Passed" : "Failed"}
                  </Badge>
                  <span className="truncate text-sm font-semibold text-foreground">
                    {getLesson(attempt.lessonId)?.title ?? attempt.lessonId}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2.5 text-xs">
                  <Badge tone="neutral" className="shrink-0 text-xs">
                    {attempt.hintsUsed} {attempt.hintsUsed === 1 ? "hint" : "hints"}
                  </Badge>
                  <span className="whitespace-nowrap text-muted-foreground">
                    {dateLabel(attempt.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No exercise attempts yet.
          </p>
        )}
      </Card>

      {/* 5. Storage and shared files: Stretches from left to right across the whole width */}
      <Card className="min-w-0 overflow-hidden p-0 w-full" data-testid="admin-user-files">
        <div className="p-5 sm:p-6 pb-4">
          <div className="flex items-center gap-2">
            <HardDrive size={18} className="text-primary-text" />
            <h2 className="text-lg font-semibold tracking-tight">Storage and shared files</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {profile.fileCount} {profile.fileCount === 1 ? "file" : "files"} use{" "}
            <span className="font-medium text-foreground">{formatBytes(profile.storageUsed)}</span>.
            {" "}{profile.files.length} shared with administrators.
          </p>
        </div>
        {profile.files.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-160 text-left text-sm">
              <thead className="border-y border-border bg-muted text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">File</th>
                  <th scope="col" className="px-5 py-3 font-medium">Kind</th>
                  <th scope="col" className="px-5 py-3 font-medium">Size</th>
                  <th scope="col" className="px-5 py-3 font-medium">Uploaded</th>
                  <th scope="col" className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {profile.files.map((file) => (
                  <tr
                    key={file.id}
                    className="row-sweep"
                    data-testid={`row-admin-user-file-${file.id}`}
                  >
                    <td className="px-5 py-3.5 font-medium text-foreground">{file.name}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone="neutral">{file.kind}</Badge>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-muted-foreground">
                      {formatBytes(file.size)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground">
                      {dateLabel(file.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <a
                          href={`/api/files/${file.id}`}
                          className="text-xs font-semibold text-primary-text hover:underline"
                          data-testid={`link-admin-download-${file.id}`}
                        >
                          Download
                        </a>
                        <AdminFileActions fileId={file.id} name={file.name} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5 pt-0">
            <p className="text-sm text-muted-foreground">
              This learner has not shared any files with administrators. Private
              filenames are not shown.
            </p>
          </div>
        )}
      </Card>

      {/* 2. Recent activity: Should be in two columns as they are in the admin activity */}
      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <Activity size={18} className="text-primary-text" />
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Recent activity</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              The last 30 recorded events for this account.
            </p>
          </div>
        </div>
        {profile.activity.length ? (
          <ul className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3" role="list">
            {profile.activity.map((event) => (
              <li
                key={event.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-3.5 py-2.5 transition-colors hover:bg-muted"
              >
                <div className="flex min-w-0 items-center gap-2 truncate">
                  <Badge tone="neutral" className="shrink-0 text-xs capitalize">
                    {event.kind.replace(/-/g, " ")}
                  </Badge>
                  {event.detail ? (
                    <span className="truncate text-sm text-foreground">
                      {event.detail}
                    </span>
                  ) : null}
                </div>
                <ClientDate
                  stamp={event.createdAt}
                  className="shrink-0 whitespace-nowrap text-xs text-muted-foreground"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">No activity yet.</p>
        )}
      </Card>

      {/* Sessions and access */}
      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-user-sessions">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <ShieldAlert size={20} className="text-warning-text" />
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Sessions and access</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Manage active device authentications and administrative moderation controls.
              </p>
            </div>
          </div>
          <Badge tone={profile.sessions.length > 0 ? "good" : "neutral"} className="self-start sm:self-auto">
            {profile.sessions.length} {profile.sessions.length === 1 ? "Active Session" : "Active Sessions"}
          </Badge>
        </div>

        {/* 1. All sessions in two columns */}
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Device Sessions
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {profile.sessions.length} {profile.sessions.length === 1 ? "device" : "devices"} connected
            </span>
          </div>

          {profile.sessions.length ? (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3" role="list">
              {profile.sessions.map((session, index) => (
                <li
                  key={session.token}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted px-4 py-3 text-xs transition-colors hover:bg-muted"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-subtle text-primary-text">
                      <KeyRound size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">
                        Device #{index + 1}
                      </p>
                      <p className="text-2xs text-muted-foreground font-mono truncate">
                        Token: ••••••{session.token.slice(-6)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-medium text-foreground">
                      <ClientDate stamp={session.createdAt} />
                    </p>
                    <p className="text-2xs text-muted-foreground">
                      Expires {dateLabel(session.expiresAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No active device sessions found.
            </div>
          )}
        </div>

        {/* 2. Moderation actions at the bottom in one column with relevant information */}
        <div className="mt-6 rounded-xl border border-border bg-muted p-5 space-y-4">
          <div className="space-y-1 border-b border-border-subtle pb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Account Moderation &amp; Controls
            </span>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Execute account-level administrative actions for this learner. <strong>Banning</strong> prevents logging in; <strong>signing out</strong> terminates all device bearer tokens; <strong>editing</strong> modifies the username handle; <strong>deleting</strong> permanently destroys all learning progress, submissions, and stored files.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-1">
            <div className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Target:</span>{" "}
              <span className="font-mono text-foreground">{user.name}</span>{" "}
              {user.username ? (
                <span className="text-muted-foreground">(@{user.username})</span>
              ) : null}
              {" · "}
              <span className="font-semibold text-foreground">Account Status:</span>{" "}
              <span className={active ? "text-success-text font-semibold" : "text-danger-text font-semibold"}>
                {active ? "Active" : "Banned"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <AdminUserActions
                userId={user.id}
                name={user.name}
                username={user.username}
                active={active}
                role={user.role}
                forceNameChange={Boolean(user.forceNameChange)}
                showView={false}
              />
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
