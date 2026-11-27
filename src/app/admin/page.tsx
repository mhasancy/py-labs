import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AdminCharts } from "@/components/admin-charts";
import { Card } from "@/components/ui";
import { PageHero, StatStrip } from "@/components/run-it";
import { getLesson, getModule } from "@/content";
import { adminOverview } from "@/db/queries/admin";
import {
  adminStorageTotals,
  globalStorageStatus,
  storageBackendLabel,
} from "@/db/queries/files";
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

  const [overview, storage, globalStatus] = await Promise.all([
    adminOverview(),
    adminStorageTotals(),
    globalStorageStatus(),
  ]);

  return (
    <div className="space-y-8">
      <PageHero
        id="admin-title"
        size="compact"
        eyebrow="Platform controls"
        title="Admin console"
        lede="Monitor course activity, analyze trends, and manage platform resources."
      />

      <StatStrip
        label="Platform totals"
        stats={Object.entries(overview.totals).map(([label, value]) => ({
          label: titleCase(label),
          value: value.toLocaleString(),
        }))}
      />

      {/* Charts Row: signups, storage quota and learning activity side by side */}
      <AdminCharts
        signups={overview.signups}
        activity={overview.activityByDay}
        storage={{
          activeLabel: globalStatus.activeLabel,
          maxLabel: globalStatus.maxLabel,
          count: storage.count,
          percentUsed: globalStatus.percentUsed,
          classAPercent: globalStatus.classAPercent,
          classAOperationsCount: globalStatus.classAOperationsCount,
          classAMaxOps: globalStatus.classAMaxOps,
          isExceeded: globalStatus.isExceeded,
          isEmergencyPaused: globalStatus.isEmergencyPaused,
          backend: storageBackendLabel(globalStatus.backend),
        }}
      />

      {/* Breakdown Row: hardest quiz, practice completion, most-viewed lesson */}
      <section className="grid grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <DataList
          title="Hardest quizzes"
          lead="Lowest average scores across server-verified quizzes."
          empty="No completed quizzes to compare yet."
          headers={["Quiz", "Attempts", "Average"]}
          rows={overview.hardestQuizzes.map((quiz) => [
            targetLabel(quiz.scope, quiz.targetId),
            quiz.attempts,
            `${quiz.average}%`,
          ])}
        />
        <DataList
          title="Practice completion"
          lead="Self-reported completion rates across practice attempts."
          empty="No exercise attempts to compare yet."
          headers={["Lesson", "Attempts", "Completed"]}
          rows={overview.hardestExercises.map((exercise) => [
            getLesson(exercise.lessonId)?.title ?? exercise.lessonId,
            exercise.attempts,
            `${exercise.passRate}%`,
          ])}
        />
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
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{lead}</p>
      {rows.length ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted-foreground">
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
                    <td
                      key={cellIndex}
                      className={cellIndex === 0 ? "px-2 py-2.5" : "px-2 py-2.5 font-mono tabular-nums"}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">{empty}</p>
      )}
    </Card>
  );
}
