import { Skeleton } from "@/components/ui/skeleton";

export default function LeaderboardLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading leaderboard"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-36 rounded-full" />
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>

      {/* Top 3 Podium Cards */}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Loading top learners">
        {Array.from({ length: 3 }, (_, i) => (
          <div
            key={i}
            className="min-h-48 rounded-xl border border-border bg-card p-6 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-8 w-8 rounded-xl" />
            </div>
            <div className="mt-5 space-y-2">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-3.5 w-44" />
            </div>
            <div className="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between">
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="h-6 w-20" />
            </div>
          </div>
        ))}
      </section>

      {/* Leaderboard Rankings Table Card */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm border-collapse">
            <thead className="bg-muted text-xs text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3 font-semibold w-16">Rank</th>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold text-right">Total XP</th>
                <th className="px-3 py-3 font-medium text-center">Lessons</th>
                <th className="px-3 py-3 font-medium text-center">Exercises</th>
                <th className="px-3 py-3 font-medium text-center">Quizzes</th>
                <th className="px-3 py-3 font-semibold text-center">Accuracy</th>
                <th className="px-4 py-3 font-semibold text-right">Platform XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {Array.from({ length: 12 }, (_, i) => (
                <tr key={i}>
                  <td className="px-4 py-3.5">
                    <Skeleton className="h-4 w-6" />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-32" />
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Skeleton className="h-4 w-16 ml-auto" />
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <Skeleton className="h-5 w-8 rounded-md mx-auto" />
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <Skeleton className="h-5 w-8 rounded-md mx-auto" />
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <Skeleton className="h-5 w-8 rounded-md mx-auto" />
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <Skeleton className="h-4 w-12 mx-auto" />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Skeleton className="h-4 w-14 ml-auto" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <span className="sr-only">Loading leaderboard…</span>
    </div>
  );
}
