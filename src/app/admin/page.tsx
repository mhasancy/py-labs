import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminCharts } from "@/components/admin-charts";
import { PageHero, StatStrip } from "@/components/run-it";
import { adminDenied } from "@/components/admin-denied";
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

const asLabel = (text: string) =>
  text
    .replace(/([A-Z])/g, (capital) => ` ${capital.toLowerCase()}`)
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
    return adminDenied();
  }

  const [overview, storage, globalStatus] = await Promise.all([
    adminOverview(),
    adminStorageTotals(),
    globalStorageStatus(),
  ]);

  return (
    <div className="space-y-12">
      <PageHero
        id="admin-title"
        size="compact"
        title="Admin console"
        lede="What learners are doing, what is hard for them, and how much room is left."
      />

      <StatStrip
        label="Platform totals"
        stats={Object.entries(overview.totals).map(([label, value]) => ({
          label: asLabel(label),
          value: label === "verifiedQuizAverage" ? `${value}%` : value.toLocaleString(),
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
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-12 xl:grid-cols-2">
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
    <section className="min-w-0">
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1 text-base text-muted-foreground">{lead}</p>
      {rows.length ? (
        <div className="mt-3 overflow-x-auto" role="region" tabIndex={0} aria-label={title}>
          <table className="data-table">
            <thead>
              <tr>
                {headers.map((header, index) => (
                  <th key={header} scope="col" className={index === 0 ? undefined : "text-right"}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row[0]}-${index}`}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className={cellIndex === 0 ? "font-medium" : "text-right tabular-nums"}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="scope mt-4 py-1 text-base text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}
