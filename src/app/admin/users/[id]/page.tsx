import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminFileActions } from "@/components/admin-file-actions";
import { AdminUserActions } from "@/components/admin-user-actions";
import { AdminLeaderboardToggle } from "@/components/admin-leaderboard-toggle";
import { UserHandle } from "@/components/user-handle";
import { Crumbs } from "@/components/crumbs";
import { Badge, Progress } from "@/components/ui";
import { PageHero, SectionHead, StatStrip } from "@/components/run-it";
import { adminDenied } from "@/components/admin-denied";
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
    return adminDenied();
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
    <div className="space-y-12">
      <div>

        <PageHero
          crumbs={
            <Crumbs
              items={[
                { label: "Admin console", href: "/admin", testId: "link-admin" },
                { label: "Learners", href: "/admin/learners" },
                { label: user.name },
              ]}
            />
          }
          id="admin-user-title"
          size="work"
          title={user.name}
          lede={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <UserHandle username={user.username} email={user.email} size="sm" />
              {user.username && user.email ? (
                <span className="text-sm">{isPlaceholderEmail(user.email) ? `${user.username}@mahadi.net` : user.email}</span>
              ) : null}
            </div>
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pt-4" data-testid="admin-user-identity">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={user.role === "admin" ? "primary" : "neutral"}>{user.role}</Badge>
            <Badge tone={active ? "good" : "bad"}>{active ? "Active" : "Banned"}</Badge>
            <AdminLeaderboardToggle
              userId={user.id}
              initialIncluded={profile.showOnLeaderboard}
              xp={profile.snapshot.xp}
              userName={user.name}
              size="sm"
            />
          </div>
          <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Joined</dt>
              <dd className="font-medium"><ClientDate stamp={user.createdAt} /></dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last seen</dt>
              <dd className="font-medium"><ClientDate stamp={user.lastSeenAt} /></dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Signs in with</dt>
              <dd className="font-medium">{signInMethods.length ? signInMethods.join(", ") : "None linked"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Notes written</dt>
              <dd className="font-medium tabular-nums">{profile.notes}</dd>
            </div>
          </dl>
        </div>
      </div>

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

      <section data-testid="admin-heatmap" aria-labelledby="admin-heatmap-title">
        <SectionHead
          as="h2"
          size="md"
          id="admin-heatmap-title"
          title="Learning activity"
          lede="Completed lessons, saved coding practice, and finished quizzes over this learner's first 120 days."
        />
        <div
          className="mt-4 grid w-full gap-1"
          style={{
            gridTemplateColumns: `repeat(${heatmapColumns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${HEATMAP_ROWS}, minmax(0, 1fr))`,
            gridAutoFlow: "row",
          }}
          role="list"
          aria-label="Learning activity heatmap"
        >
          {heatmap.map((day) => {
            const intensity =
              day.count === 0
                ? "bg-muted"
                : day.count === 1
                  ? "bg-primary-subtle"
                  : day.count === 2
                    ? "bg-primary-border"
                    : "bg-primary";
            const activityLabel = `${day.day}: ${day.count} ${day.count === 1 ? "activity" : "activities"}`;
            return (
              <div
                key={day.day}
                role="listitem"
                className={`aspect-square rounded-[2px] ${intensity}`}
                title={activityLabel}
                aria-label={activityLabel}
                data-testid={`admin-heatmap-cell-${day.day}`}
              />
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted-foreground" aria-hidden="true">
          <span>Less</span>
          <span className="size-3 rounded-[2px] bg-muted" />
          <span className="size-3 rounded-[2px] bg-primary-subtle" />
          <span className="size-3 rounded-[2px] bg-primary-border" />
          <span className="size-3 rounded-[2px] bg-primary" />
          <span>More</span>
        </div>
      </section>

      <div className="grid gap-x-8 gap-y-12 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <section aria-labelledby="admin-modules-title">
          <SectionHead size="md" id="admin-modules-title" title="Module progress" lede="Completed lessons in every module." />
          <ul className="mt-3 border-b border-border-subtle">
            {profile.modules.map((courseModule) => (
              <li
                key={courseModule.id}
                data-testid={`admin-module-${courseModule.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1.5 border-t border-border-subtle py-2.5 sm:grid-cols-[minmax(0,1fr)_10rem_8rem]"
              >
                <span className="text-base font-medium">{courseModule.title}</span>
                <span className="text-right text-sm text-muted-foreground tabular-nums sm:order-last">
                  {courseModule.done}/{courseModule.total} ({courseModule.pct}%)
                </span>
                <Progress className="col-span-2 sm:col-span-1" value={courseModule.pct} label={`${courseModule.title} progress`} />
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-12">
          <section data-testid="card-daily-goal" aria-labelledby="admin-goal-title">
            <SectionHead
              size="md"
              id="admin-goal-title"
              title="Daily goal"
              action={
                <Badge tone={profile.dailyGoal.met ? "good" : "primary"}>{profile.dailyGoal.met ? "Met" : "In progress"}</Badge>
              }
            />
            <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums">
              {profile.dailyGoal.done}/{profile.dailyGoal.goal}
            </p>
            <p className="text-sm text-muted-foreground">
              {profile.dailyGoal.met ? "Today's goal is met." : "Activities completed today."}
            </p>
            <Progress className="mt-3" value={profile.dailyGoal.pct} label="Daily goal progress" />
          </section>

          <section aria-labelledby="admin-review-title">
            <SectionHead
              size="md"
              id="admin-review-title"
              title="Review queue"
              action={
                <Badge tone={profile.review.due > 0 ? "warn" : "good"}>
                  {profile.review.due > 0 ? `${profile.review.due} due` : "Up to date"}
                </Badge>
              }
            />
            <dl className="mt-3 grid grid-cols-2 gap-x-6 text-sm">
              {[
                ["Tracked", profile.review.total],
                ["Due now", profile.review.due],
                ["Mastered", profile.review.mastered],
                ["Cleared", profile.review.reviewsCleared],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 border-t border-border-subtle py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-base font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="border-t border-border-subtle pt-2 text-sm text-muted-foreground">
              {profile.review.nextDueAt ? `Next card due ${dateLabel(profile.review.nextDueAt)}.` : "No card is scheduled ahead."}
            </p>
          </section>
        </div>
      </div>

      <section aria-labelledby="admin-achievements-title">
        <SectionHead size="md" id="admin-achievements-title" title={`Achievements (${earnedAchievements.length})`} />
        {earnedAchievements.length ? (
          <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
            {earnedAchievements.map((achievement) => (
              <li
                key={achievement.code}
                className="flex items-baseline justify-between gap-4 border-t border-border-subtle py-2.5"
                title={`Earned ${dateLabel(achievement.earnedAt)}`}
              >
                <span className="truncate text-base font-medium">{achievement.title}</span>
                <ClientDate stamp={achievement.earnedAt} className="shrink-0 text-sm text-muted-foreground" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 py-1 text-base text-muted-foreground">No achievements earned yet.</p>
        )}
      </section>

      {/* One with nothing in it does not take half the width from the other. */}
      <div className={profile.exerciseAttempts.length && profile.quizAttempts.length ? "grid gap-x-8 gap-y-12 xl:grid-cols-2" : "grid gap-y-12"}>
        <section className="min-w-0" aria-labelledby="admin-quizzes-title">
          <SectionHead size="md" id="admin-quizzes-title" title="Recent quiz attempts" lede="The last 20 finished quizzes and exams." />
          {profile.quizAttempts.length ? (
            <div className="mt-3 scroll-cue" role="region" tabIndex={0} aria-labelledby="admin-quizzes-title">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col" className="row-head">Quiz</th>
                    <th scope="col">Kind</th>
                    <th scope="col" className="text-right">Score</th>
                    <th scope="col" className="text-right">Finished</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.quizAttempts.map((attempt) => {
                    const acc = percent(attempt.score, attempt.total);
                    return (
                      <tr key={attempt.id} data-testid={`row-admin-quiz-${attempt.id}`}>
                        <td className="row-head font-medium">{targetLabel(attempt.scope, attempt.targetId)}</td>
                        <td className="text-muted-foreground">
                          {attempt.scope === "final" ? "Final" : attempt.scope === "module" ? "Module" : "Lesson"}
                        </td>
                        <td className={acc >= 80 ? "text-right font-semibold whitespace-nowrap text-success-text tabular-nums" : "text-right whitespace-nowrap tabular-nums"}>
                          {attempt.score}/{attempt.total} ({acc}%)
                        </td>
                        <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">{dateLabel(attempt.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 py-1 text-base text-muted-foreground">No quiz attempts yet.</p>
          )}
        </section>

        <section className="min-w-0" aria-labelledby="admin-exercises-title">
          <SectionHead size="md" id="admin-exercises-title" title="Recent exercise attempts" lede="The last 20 submitted code challenges." />
          {profile.exerciseAttempts.length ? (
            <div className="mt-3 scroll-cue" role="region" tabIndex={0} aria-labelledby="admin-exercises-title">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col" className="row-head">Lesson</th>
                    <th scope="col">Result</th>
                    <th scope="col" className="text-right">Hints</th>
                    <th scope="col" className="text-right">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.exerciseAttempts.map((attempt) => (
                    <tr key={attempt.id} data-testid={`row-admin-exercise-${attempt.id}`}>
                      <td className="row-head font-medium">{getLesson(attempt.lessonId)?.title ?? attempt.lessonId}</td>
                      <td className={attempt.passed === 1 ? "font-semibold text-success-text" : "text-danger-text"}>
                        {attempt.passed === 1 ? "Passed" : "Failed"}
                      </td>
                      <td className="text-right tabular-nums">{attempt.hintsUsed}</td>
                      <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">{dateLabel(attempt.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 py-1 text-base text-muted-foreground">No exercise attempts yet.</p>
          )}
        </section>
      </div>

      <section data-testid="admin-user-files" aria-labelledby="admin-user-files-title">
        <SectionHead
          size="md"
          id="admin-user-files-title"
          title="Storage and shared files"
          lede={
            <>
              {profile.fileCount} {profile.fileCount === 1 ? "file uses" : "files use"}{" "}
              <span className="font-semibold text-foreground">{formatBytes(profile.storageUsed)}</span>. {profile.files.length} shared
              with administrators.
            </>
          }
        />
        {profile.files.length ? (
          <div className="mt-3 scroll-cue" role="region" tabIndex={0} aria-labelledby="admin-user-files-title">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="row-head">File</th>
                  <th scope="col">Kind</th>
                  <th scope="col" className="text-right">Size</th>
                  <th scope="col">Uploaded</th>
                  <th scope="col" className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {profile.files.map((file) => (
                  <tr key={file.id} data-testid={`row-admin-user-file-${file.id}`}>
                    <td className="row-head font-medium">{file.name}</td>
                    <td>
                      <Badge tone="neutral">{file.kind}</Badge>
                    </td>
                    <td className="text-right whitespace-nowrap text-muted-foreground tabular-nums">{formatBytes(file.size)}</td>
                    <td className="whitespace-nowrap text-muted-foreground tabular-nums">{dateLabel(file.createdAt)}</td>
                    <td className="text-right">
                      <div className="inline-flex items-center justify-end gap-3 whitespace-nowrap">
                        <a
                          href={`/api/files/${file.id}`}
                          className="inline-flex min-h-9 items-center text-sm font-semibold text-link text-primary-text"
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
          <p className="mt-4 max-w-2xl py-1 text-base text-muted-foreground">
            This learner has not shared any files with administrators. Private filenames are not shown.
          </p>
        )}
      </section>

      <section className="min-w-0" aria-labelledby="admin-user-activity-title">
        <SectionHead size="md" id="admin-user-activity-title" title="Recent activity" lede="The last 30 recorded events for this account." />
        {profile.activity.length ? (
          <div className="mt-3 scroll-cue" role="region" tabIndex={0} aria-labelledby="admin-user-activity-title">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">What</th>
                  <th scope="col">Detail</th>
                  <th scope="col" className="text-right">When</th>
                </tr>
              </thead>
              <tbody>
                {profile.activity.map((event) => (
                  <tr key={event.id}>
                    <td className="font-medium whitespace-nowrap">{event.kind.replace(/-/g, " ")}</td>
                    <td className="w-full text-muted-foreground">{event.detail}</td>
                    <td className="text-right whitespace-nowrap text-muted-foreground">
                      <ClientDate stamp={event.createdAt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 py-1 text-base text-muted-foreground">No activity yet.</p>
        )}
      </section>

      <section data-testid="admin-user-sessions" aria-labelledby="admin-sessions-title">
        <SectionHead
          size="md"
          id="admin-sessions-title"
          title="Sessions and access"
          lede={`${profile.sessions.length} active ${profile.sessions.length === 1 ? "session" : "sessions"}.`}
        />
        {profile.sessions.length ? (
          <div className="mt-3 scroll-cue" role="region" tabIndex={0} aria-labelledby="admin-sessions-title">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" className="row-head">Device</th>
                  <th scope="col">Token</th>
                  <th scope="col">Signed in</th>
                  <th scope="col" className="text-right">Expires</th>
                </tr>
              </thead>
              <tbody>
                {profile.sessions.map((session, index) => (
                  <tr key={session.token}>
                    <td className="row-head font-medium whitespace-nowrap">Device #{index + 1}</td>
                    <td className="font-mono text-muted-foreground">••••••{session.token.slice(-6)}</td>
                    <td className="whitespace-nowrap"><ClientDate stamp={session.createdAt} /></td>
                    <td className="text-right whitespace-nowrap text-muted-foreground">{dateLabel(session.expiresAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 py-1 text-base text-muted-foreground">No active device sessions found.</p>
        )}

        <div className="mt-8 space-y-4">
          <h3 className="text-lg font-bold tracking-tight">Account controls</h3>
          <p className="max-w-3xl text-base leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Ban</strong> stops this learner from signing in. <strong className="text-foreground">Sign out</strong> ends
            every session on every device. <strong className="text-foreground">Edit ID</strong> changes the username.{" "}
            <strong className="text-foreground">Delete</strong> permanently destroys all learning progress, submissions, and stored files.
          </p>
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
      </section>
    </div>
  );
}
