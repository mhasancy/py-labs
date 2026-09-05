import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  BellRing,
  HardDrive,
  LifeBuoy,
  MessageSquare,
  ShieldAlert,
  Users,
} from "lucide-react";
import { AdminCharts } from "@/components/admin-charts";
import {
  ButtonLink,
  Card,
  PageHeader,
  Stat,
} from "@/components/ui";
import { getLesson, getModule } from "@/content";
import {
  adminFeedbackCount,
  adminOverview,
  adminStorageTotals,
  globalStorageStatus,
  pendingAdminRecoveryCount,
} from "@/lib/queries";
import { requireAdmin, signInPath } from "@/lib/session";

export const metadata: Metadata = {
  title: "Admin console",
  description: "PyLabs administrative overview, telemetry, and management.",
};

const titleCase = (text: string) =>
  text
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (match) => match.toUpperCase());

const targetLabel = (scope: string, id: string) => {
  if (scope === "lesson") return getLesson(id)?.title ?? id;
  if (scope === "module") return getModule(id)?.title ?? id;
  if (scope === "exam" && id === "final") return "Course Final Exam";
  return id;
};

export default async function AdminPage() {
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

  const overview = await adminOverview();
  const storage = await adminStorageTotals();
  const globalStatus = await globalStorageStatus();
  const recoveryRequests = await pendingAdminRecoveryCount();
  const feedbackCount = await adminFeedbackCount();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Platform controls"
        title="Admin console"
        lead="Monitor course activity, analyze trends, and manage platform resources."
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink
              href="/admin/learners"
              variant="outline"
              data-testid="link-admin-learners"
            >
              <Users size={16} />
              Learners
            </ButtonLink>
            <ButtonLink
              href="/admin/activity"
              variant="outline"
              data-testid="link-admin-activity"
            >
              <Activity size={16} />
              Recent activity
            </ButtonLink>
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

      {/* Metrics Row */}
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

      {/* Main Workspace + Compact Charts Side Rail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Main Column: Quick Management & Learning Analytics */}
        <div className="space-y-6 lg:col-span-8">
          {/* Quick Management Links Card */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-5 flex flex-col justify-between border-l-4 border-l-primary hover:bg-bg-subtle/30 transition-colors">
              <div>
                <div className="flex items-center gap-2 text-primary">
                  <Users size={18} />
                  <span className="text-xs font-bold uppercase tracking-wider">User Directory</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold">Learners Management</h3>
                <p className="mt-1 text-xs text-muted-fg leading-relaxed">
                  Search learners, grant admin privileges, ban or unban accounts, and review profiles.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border">
                <ButtonLink href="/admin/learners" variant="outline" size="sm" className="w-full justify-between">
                  <span>Open Learners</span>
                  <ArrowRight size={14} />
                </ButtonLink>
              </div>
            </Card>

            <Card className="p-5 flex flex-col justify-between border-l-4 border-l-secondary hover:bg-bg-subtle/30 transition-colors">
              <div>
                <div className="flex items-center gap-2 text-secondary">
                  <Activity size={18} />
                  <span className="text-xs font-bold uppercase tracking-wider">Audit Trail</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold">Recent Activity</h3>
                <p className="mt-1 text-xs text-muted-fg leading-relaxed">
                  Chronological event feed of learner registrations, logins, exercises, and system actions.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border">
                <ButtonLink href="/admin/activity" variant="outline" size="sm" className="w-full justify-between">
                  <span>View Activity Log</span>
                  <ArrowRight size={14} />
                </ButtonLink>
              </div>
            </Card>
          </div>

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
        </div>

        {/* Side Column ("smaller side"): New signups & Learning activity charts */}
        <div className="space-y-5 lg:col-span-4">
          <AdminCharts
            signups={overview.signups}
            activity={overview.activityByDay}
            compact
          />
        </div>
      </div>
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
          <table className="w-full min-w-[380px] text-left text-sm">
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
