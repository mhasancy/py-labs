import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Activity, BellRing, HardDrive, LifeBuoy, MessageSquare, Search, ShieldAlert } from "lucide-react";
import { AdminCharts } from "@/components/admin-charts";
import { AdminUserActions } from "@/components/admin-user-actions";
import { AdminLeaderboardToggle } from "@/components/admin-leaderboard-toggle";
import { UserHandle } from "@/components/user-handle";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Input,
  PageHeader,
  Stat,
} from "@/components/ui";
import { getLesson, getModule } from "@/content";
import {
  adminActivity,
  adminFeedbackCount,
  adminOverview,
  adminStorageTotals,
  adminUsers,
  globalStorageStatus,
  pendingAdminRecoveryCount,
} from "@/lib/queries";
import { requireAdmin, signInPath } from "@/lib/session";
import { ClientDate } from "@/components/client-date";

export const metadata: Metadata = {
  title: "Admin",
  description: "Manage MahadiLabs learners and review learning activity.",
};
const titleCase = (value: string) =>
  value
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase());
const targetLabel = (scope: string, targetId: string) =>
  scope === "final"
    ? "Final exam"
    : scope === "module"
      ? (getModule(targetId)?.title ?? targetId)
      : (getLesson(targetId)?.title ?? targetId);

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>;
}) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHENTICATED")
      redirect(await signInPath("/admin"));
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
  const params = await searchParams;
  const rawQ = params.q;
  const search = typeof rawQ === "string" ? rawQ : "";
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const requestedPage = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const overview = await adminOverview();
  const usersPage = await adminUsers(search, requestedPage, 25);
  const users = usersPage.items;
  const activity = await adminActivity();
  const storage = await adminStorageTotals();
  const globalStatus = await globalStorageStatus();
  const recoveryRequests = await pendingAdminRecoveryCount();
  const feedbackCount = await adminFeedbackCount();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform controls"
        title="Admin console"
        lead="Monitor course activity and manage learner access."
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              href="/admin/feedback"
              variant="outline"
              data-testid="link-admin-feedback"
            >
              <MessageSquare size={16} />
              Feedback{feedbackCount ? ` (${feedbackCount})` : ""}
            </ButtonLink>
            <ButtonLink
              href="/admin/recovery"
              variant="outline"
              data-testid="link-admin-recovery"
            >
              <LifeBuoy size={16} />
              Recovery requests{recoveryRequests ? ` (${recoveryRequests})` : ""}
            </ButtonLink>
            <ButtonLink
              href="/admin/notifications"
              variant="outline"
              data-testid="link-admin-notifications"
            >
              <BellRing size={16} />
              Notifications
            </ButtonLink>
            <ButtonLink
              href="/admin/files"
              variant="outline"
              data-testid="link-admin-files"
            >
              <HardDrive size={16} />
              Stored files & Quota
            </ButtonLink>
          </div>
        }
      />
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(overview.totals).map(([label, value]) => (
          <Stat
            key={label}
            label={titleCase(label)}
            value={value.toLocaleString()}
          />
        ))}
        <Link
          href="/admin/files"
          className="block rounded-xl transition-transform hover:scale-[1.01]"
          data-testid="stat-storage"
        >
          <Stat
            label="Storage & Monthly Quota"
            value={`${globalStatus.monthlyLabel} / ${globalStatus.maxLabel}`}
            hint={`${storage.count.toLocaleString()} files · ${globalStatus.isExceeded ? "Paused" : `${globalStatus.percentUsed.toFixed(1)}% used`}`}
          />
        </Link>
      </section>
      <AdminCharts
        signups={overview.signups}
        activity={overview.activityByDay}
      />
      <section className="grid gap-6 xl:grid-cols-2">
        <DataList
          title="Hardest quizzes"
          lead="Lowest average scores across completed quizzes."
          empty="No completed quizzes to compare yet."
          headers={["Quiz", "Attempts", "Average"]}
          rows={overview.hardestQuizzes.map((quiz) => [
            targetLabel(quiz.scope, quiz.targetId),
            quiz.attempts,
            `${quiz.average}%`,
          ])}
        />
        <DataList
          title="Hardest exercises"
          lead="Lowest pass rates across submitted exercises."
          empty="No exercise attempts to compare yet."
          headers={["Lesson", "Attempts", "Pass rate"]}
          rows={overview.hardestExercises.map((exercise) => [
            getLesson(exercise.lessonId)?.title ?? exercise.lessonId,
            exercise.attempts,
            `${exercise.passRate}%`,
          ])}
        />
      </section>
      <DataList
        title="Most-viewed lessons"
        lead="Most opened lessons, with completed lesson counts."
        empty="No lesson progress has been recorded yet."
        headers={["Lesson", "Learners", "Completions"]}
        rows={overview.popularLessons.map((lesson) => [
          getLesson(lesson.lessonId)?.title ?? lesson.lessonId,
          lesson.learners,
          lesson.completions,
        ])}
      />
      <section>
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Learners</h2>
              <p className="mt-1 text-sm text-muted-fg">
                Search learners and update account access.
              </p>
            </div>
            <form className="flex w-full gap-2 sm:w-auto">
              <label className="sr-only" htmlFor="user-search">
                Search name, username or email
              </label>
              <Input
                id="user-search"
                name="q"
                type="search"
                defaultValue={search}
                placeholder="Search name, username or email"
                className="sm:w-72"
                data-testid="input-user-search"
              />
              <Button type="submit" variant="outline">
                <Search size={16} />
                Search
              </Button>
            </form>
          </div>
          {users.length ? (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-bg-subtle text-xs text-muted-fg">
                  <tr>
                    <th className="px-3 py-3 font-medium">Name</th>
                    <th className="px-3 py-3 font-medium">Email</th>
                    <th className="px-2 py-3 font-medium">Role</th>
                    <th className="px-2 py-3 font-medium">Status</th>
                    <th className="px-2 py-3 font-medium text-right">XP</th>
                    <th className="px-2 py-3 font-medium text-right">Lessons</th>
                    <th className="px-2 py-3 font-medium text-right">Accuracy</th>
                    <th className="px-3 py-3 font-medium text-center whitespace-nowrap">Leaderboard</th>
                    <th className="px-3 py-3 font-medium whitespace-nowrap">Last seen</th>
                    <th className="px-3 py-3 font-medium whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((row) => (
                    <tr
                      key={row.id}
                      className="border-t border-border"
                      data-testid={`row-admin-user-${row.id}`}
                    >
                      <td className="px-3 py-3 font-medium">
                        <div className="flex flex-col gap-0.5">
                          <Link
                            href={`/admin/users/${row.id}`}
                            className="text-sm font-semibold text-fg hover:text-primary hover:underline transition-colors"
                            data-testid={`link-admin-user-${row.id}`}
                          >
                            {row.name}
                          </Link>
                          <div
                            className="inline-flex items-center"
                            data-testid={`text-admin-username-${row.id}`}
                          >
                            <UserHandle username={row.username} size="xs" />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-muted-fg">{row.email}</td>
                      <td className="px-2 py-3">
                        <Badge
                          tone={row.role === "admin" ? "primary" : "neutral"}
                        >
                          {row.role}
                        </Badge>
                      </td>
                      <td className="px-2 py-3">
                        <Badge tone={row.active ? "good" : "bad"}>
                          {row.active ? "Active" : "Banned"}
                        </Badge>
                      </td>
                      <td className="px-2 py-3 tabular-nums text-right">{row.xp}</td>
                      <td className="px-2 py-3 tabular-nums text-right">
                        {row.lessonsCompleted}
                      </td>
                      <td className="px-2 py-3 tabular-nums text-right">
                        {row.accuracy}%
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <AdminLeaderboardToggle
                          userId={row.id}
                          initialIncluded={row.showOnLeaderboard}
                          xp={row.xp}
                          userName={row.name}
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-muted-fg">
                        <ClientDate stamp={row.lastSeenAt} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <AdminUserActions
                          userId={row.id}
                          name={row.name}
                          username={row.username}
                          active={row.active}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-5 rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-fg">
              No learners match this search.
            </p>
          )}
          {usersPage.totalPages > 1 ? (
            <nav
              className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
              aria-label="Learner pages"
            >
              <p className="text-sm text-muted-fg">
                Page {usersPage.page} of {usersPage.totalPages} · {usersPage.total} learners
              </p>
              <div className="flex gap-2">
                {usersPage.page > 1 ? (
                  <ButtonLink
                    variant="outline"
                    href={`/admin?${new URLSearchParams({ q: search, page: String(usersPage.page - 1) })}`}
                  >
                    Previous
                  </ButtonLink>
                ) : null}
                {usersPage.page < usersPage.totalPages ? (
                  <ButtonLink
                    variant="outline"
                    href={`/admin?${new URLSearchParams({ q: search, page: String(usersPage.page + 1) })}`}
                  >
                    Next
                  </ButtonLink>
                ) : null}
              </div>
            </nav>
          ) : null}
        </Card>
      </section>
      <section>
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Activity size={18} className="text-primary" />
            <div>
              <h2 className="text-xl font-semibold">Recent activity</h2>
              <p className="mt-1 text-sm text-muted-fg">
                The latest learner and administrator events.
              </p>
            </div>
          </div>
          {activity.length ? (
            <ul className="mt-5 divide-y divide-border" role="list">
              {activity.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{event.kind.replace(/-/g, " ")}</Badge>
                    <span className="text-sm font-medium">
                      {event.name ?? event.email ?? "System"}
                    </span>
                    {event.detail ? (
                      <span className="text-sm text-muted-fg">
                        {event.detail}
                      </span>
                    ) : null}
                  </div>
                  <ClientDate
                    stamp={event.createdAt}
                    className="whitespace-nowrap text-xs text-muted-fg"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 text-sm text-muted-fg">No activity yet.</p>
          )}
        </Card>
      </section>
    </div>
  );
}

function DataList({
  title,
  lead,
  empty,
  headers,
  rows,
}: {
  title: string;
  lead: string;
  empty: string;
  headers: string[];
  rows: (string | number)[][];
}) {
  return (
    <Card className="min-w-0 p-5 sm:p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-fg">{lead}</p>
      {rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="text-xs text-muted-fg">
              <tr>
                {headers.map((header) => (
                  <th
                    key={header}
                    className="border-b border-border px-2 py-2 font-medium"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={`${row[0]}-${index}`}
                  className="border-b border-border last:border-0"
                >
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-2 py-2.5">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-fg">{empty}</p>
      )}
    </Card>
  );
}
