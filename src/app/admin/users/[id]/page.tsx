import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Award,
  HardDrive,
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
  PageHeader,
  Progress,
  Stat,
} from "@/components/ui";
import { STATS, getLesson, getModule } from "@/content";
import { ACHIEVEMENT_BY_CODE } from "@/lib/achievements";
import { adminLearnerProfile } from "@/db/queries/admin";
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
          <ShieldAlert size={30} className="mx-auto text-warn" />
          <h1 className="mt-4 text-2xl font-semibold">
            You need an admin account
          </h1>
          <p className="mt-2 text-sm text-muted-fg">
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

  return (
    <div className="space-y-6">
      <Crumbs
        items={[
          { label: "Admin console", href: "/admin" },
          { label: "Learners", href: "/admin/learners" },
          { label: user.name },
        ]}
      />
      <PageHeader
        eyebrow="Learner detail"
        title={user.name}
        lead={
          <div className="flex flex-wrap items-center gap-2">
            <UserHandle username={user.username} email={user.email} size="sm" />
            {user.username && user.email ? (
              isPlaceholderEmail(user.email) ? (
                <span className="font-sans text-xs text-fg/90">
                  {user.username}@mahadi.net
                </span>
              ) : (
                <span className="font-sans text-xs text-fg/90">{user.email}</span>
              )
            ) : null}
          </div>
        }
        actions={
          <ButtonLink href="/admin" variant="outline" data-testid="link-admin">
            <ArrowLeft size={16} />
            Admin console
          </ButtonLink>
        }
      />

      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-user-identity">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={user.role === "admin" ? "primary" : "neutral"}>
            {user.role}
          </Badge>
          <Badge tone={active ? "good" : "bad"}>
            {active ? "Active" : "Banned"}
          </Badge>
          <AdminLeaderboardToggle
            userId={user.id}
            initialIncluded={profile.showOnLeaderboard}
            xp={profile.snapshot.xp}
            userName={user.name}
            size="sm"
          />
          <span className="text-sm text-muted-fg">
            Joined <ClientDate stamp={user.createdAt} />
          </span>
          <span className="text-sm text-muted-fg">
            Last seen <ClientDate stamp={user.lastSeenAt} />
          </span>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
              Sign-in methods
            </dt>
            <dd className="mt-1 font-medium">
              {signInMethods.length ? signInMethods.join(", ") : "None linked"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
              Notes written
            </dt>
            <dd className="mt-1 font-medium tabular-nums">{profile.notes}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
              Bookmarks
            </dt>
            <dd className="mt-1 font-medium tabular-nums">
              {profile.bookmarks}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-muted-fg">
          Moderation controls for this account sit at the bottom of the page.
        </p>
      </Card>

      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        aria-label="Learner statistics"
      >
        <Stat label="Total XP" value={snapshot.xp.toLocaleString()} />
        <Stat
          label="Lessons complete"
          value={`${lessonsCompleted}/${STATS.lessons}`}
        />
        <Stat
          label="Exercises passed"
          value={`${exercisesPassed}/${STATS.exercises}`}
        />
        <Stat label="Quizzes taken" value={quizzes.length.toLocaleString()} />
        <Stat label="Average score" value={`${averageScore}%`} />
        <Stat
          label="Current streak"
          value={`${snapshot.streak} ${snapshot.streak === 1 ? "day" : "days"}`}
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <Card className="min-w-0 p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Module progress</h2>
          <p className="mt-1 text-sm text-muted-fg">
            Completed lessons in each module.
          </p>
          <ul className="mt-5 space-y-4" role="list">
            {profile.modules.map((courseModule) => (
              <li
                key={courseModule.id}
                data-testid={`admin-module-${courseModule.id}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="text-sm font-medium">
                    {courseModule.title}
                  </span>
                  <span className="text-xs tabular-nums text-muted-fg">
                    {courseModule.done}/{courseModule.total} lessons,{" "}
                    {courseModule.pct}%
                  </span>
                </div>
                <Progress
                  className="mt-2"
                  value={courseModule.pct}
                  label={`${courseModule.title} progress`}
                />
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card className="min-w-0 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <RotateCcw size={18} className="text-primary" />
              <h2 className="text-xl font-semibold">Review queue</h2>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                  Tracked
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {profile.review.total}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                  Due now
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {profile.review.due}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                  Mastered
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {profile.review.mastered}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-fg uppercase">
                  Reviews cleared
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {profile.review.reviewsCleared}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-fg">
              {profile.review.nextDueAt
                ? `Next card due ${dateLabel(profile.review.nextDueAt)}.`
                : "No card is scheduled ahead."}
            </p>
          </Card>

          <Card className="min-w-0 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Target size={18} className="text-primary" />
              <h2 className="text-xl font-semibold">Daily goal</h2>
            </div>
            <p className="mt-1 text-sm text-muted-fg">
              {profile.dailyGoal.done} of {profile.dailyGoal.goal} activities
              done today.
            </p>
            <Progress
              className="mt-4"
              value={profile.dailyGoal.pct}
              label="Daily goal progress"
            />
            <p className="mt-3 text-xs text-muted-fg">
              {profile.dailyGoal.met
                ? "Today's goal is met."
                : "Today's goal is not met yet."}
            </p>
          </Card>
        </div>
      </section>

      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Award size={18} className="text-primary" />
          <div>
            <h2 className="text-xl font-semibold">Achievements</h2>
            <p className="mt-1 text-sm text-muted-fg">
              {earnedAchievements.length} earned.
            </p>
          </div>
        </div>
        {earnedAchievements.length ? (
          <ul className="mt-4 flex flex-wrap gap-2" role="list">
            {earnedAchievements.map((achievement) => (
              <li key={achievement.code}>
                <Badge
                  tone="good"
                  title={`Earned ${dateLabel(achievement.earnedAt)}`}
                >
                  {achievement.title}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-fg">
            No achievements earned yet.
          </p>
        )}
      </Card>

      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-heatmap">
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
          {profile.heatmap.map((day) => {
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
                className={`aspect-square rounded-sm ${intensity}`}
                title={activityLabel}
                aria-label={activityLabel}
                data-testid={`admin-heatmap-cell-${day.day}`}
              />
            );
          })}
        </div>
      </Card>

      <section className="grid gap-6 xl:grid-cols-2">
        <Card className="min-w-0 p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Recent quiz attempts</h2>
          <p className="mt-1 text-sm text-muted-fg">
            The last 20 finished quizzes.
          </p>
          {profile.quizAttempts.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-[420px] text-left text-sm">
                <thead className="text-xs text-muted-fg">
                  <tr>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Quiz
                    </th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Score
                    </th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Taken
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {profile.quizAttempts.map((attempt) => (
                    <tr
                      key={attempt.id}
                      className="border-b border-border last:border-0"
                      data-testid={`row-admin-quiz-${attempt.id}`}
                    >
                      <td className="px-2 py-2.5">
                        {targetLabel(attempt.scope, attempt.targetId)}
                      </td>
                      <td className="px-2 py-2.5 tabular-nums">
                        {attempt.score}/{attempt.total}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-muted-fg">
                        {dateLabel(attempt.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-fg">No quiz attempts yet.</p>
          )}
        </Card>

        <Card className="min-w-0 p-5 sm:p-6">
          <h2 className="text-xl font-semibold">Recent exercise attempts</h2>
          <p className="mt-1 text-sm text-muted-fg">
            The last 20 submitted exercises.
          </p>
          {profile.exerciseAttempts.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-[420px] text-left text-sm">
                <thead className="text-xs text-muted-fg">
                  <tr>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Lesson
                    </th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Result
                    </th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Hints
                    </th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Submitted
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {profile.exerciseAttempts.map((attempt) => (
                    <tr
                      key={attempt.id}
                      className="border-b border-border last:border-0"
                      data-testid={`row-admin-exercise-${attempt.id}`}
                    >
                      <td className="px-2 py-2.5">
                        {getLesson(attempt.lessonId)?.title ?? attempt.lessonId}
                      </td>
                      <td className="px-2 py-2.5">
                        <Badge tone={attempt.passed === 1 ? "good" : "bad"}>
                          {attempt.passed === 1 ? "Passed" : "Failed"}
                        </Badge>
                      </td>
                      <td className="px-2 py-2.5 tabular-nums">
                        {attempt.hintsUsed}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-muted-fg">
                        {dateLabel(attempt.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-fg">
              No exercise attempts yet.
            </p>
          )}
        </Card>
      </section>

      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-user-files">
        <div className="flex items-center gap-2">
          <HardDrive size={18} className="text-primary" />
          <div>
            <h2 className="text-xl font-semibold">Storage and shared files</h2>
            <p className="mt-1 text-sm text-muted-fg">
              {profile.fileCount} files use {formatBytes(profile.storageUsed)}.
              {" "}{profile.files.length} shared with administrators.
            </p>
          </div>
        </div>
        {profile.files.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="min-w-[640px] text-left text-sm">
              <thead className="bg-bg-subtle text-xs text-muted-fg">
                <tr>
                  <th className="px-3 py-3 font-medium">File</th>
                  <th className="px-3 py-3 font-medium">Kind</th>
                  <th className="px-3 py-3 font-medium">Size</th>
                  <th className="px-3 py-3 font-medium">Uploaded</th>
                  <th className="px-3 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {profile.files.map((file) => (
                  <tr
                    key={file.id}
                    className="border-t border-border"
                    data-testid={`row-admin-user-file-${file.id}`}
                  >
                    <td className="px-3 py-3 font-medium">{file.name}</td>
                    <td className="px-3 py-3">
                      <Badge>{file.kind}</Badge>
                    </td>
                    <td className="px-3 py-3 tabular-nums">
                      {formatBytes(file.size)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted-fg">
                      {dateLabel(file.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={`/api/files/${file.id}`}
                          className="text-sm text-primary hover:underline"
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
          <p className="mt-5 text-sm text-muted-fg">
            This learner has not shared any files with administrators. Private
            filenames are not shown.
          </p>
        )}
      </Card>

      <Card className="min-w-0 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Activity size={18} className="text-primary" />
          <div>
            <h2 className="text-xl font-semibold">Recent activity</h2>
            <p className="mt-1 text-sm text-muted-fg">
              The last 30 recorded events for this account.
            </p>
          </div>
        </div>
        {profile.activity.length ? (
          <ul className="mt-5 divide-y divide-border" role="list">
            {profile.activity.map((event) => (
              <li
                key={event.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{event.kind.replace(/-/g, " ")}</Badge>
                  {event.detail ? (
                    <span className="text-sm text-muted-fg">
                      {event.detail}
                    </span>
                  ) : null}
                </div>
                <time className="whitespace-nowrap text-xs text-muted-fg">
                  {dateLabel(event.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 text-sm text-muted-fg">No activity yet.</p>
        )}
      </Card>

      <Card className="min-w-0 p-5 sm:p-6" data-testid="admin-user-sessions">
        <h2 className="text-xl font-semibold">Sessions and access</h2>
        <p className="mt-1 text-sm text-muted-fg">
          {profile.sessions.length} signed-in{" "}
          {profile.sessions.length === 1 ? "device" : "devices"}. Signing out
          everywhere clears every session without changing account access.
          Deleting the account removes all of their progress.
        </p>
        <div className="mt-4">
          <AdminUserActions
            userId={user.id}
            name={user.name}
            username={user.username}
            active={active}
            role={user.role}
            showView={false}
          />
        </div>
      </Card>
    </div>
  );
}
