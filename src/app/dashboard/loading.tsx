import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-6"
      role="status"
      aria-label="Loading dashboard"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-5 w-full max-w-lg" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg shrink-0" />
      </div>

      {/* 6 Key Learning Metric Stats (grid gap-3 sm:grid-cols-2 xl:grid-cols-3) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-4 space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </div>

      {/* Learning Activity 120-day Heatmap (Full Width) */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded-md" />
            <div className="space-y-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="w-full overflow-x-auto">
          <div className="flex flex-col gap-1.5 min-w-[700px]">
            {Array.from({ length: 5 }, (_, row) => (
              <div key={row} className="flex gap-1.5">
                {Array.from({ length: 24 }, (_, col) => (
                  <Skeleton key={col} className="h-5 flex-1 min-w-[18px] rounded-[3px]" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3-Column Section: Next Action, Daily Goal, Keep the momentum */}
      <div className="grid gap-6 xl:grid-cols-3">
        {/* Next Lesson / Continue learning */}
        <div className="rounded-xl border border-primary-border bg-primary-subtle p-5 sm:p-6 space-y-4">
          <Skeleton className="h-5 w-28 rounded-full" />
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-full" />
          <div className="flex items-center justify-between pt-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>

        {/* Daily Goal */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded-md" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3.5 w-36" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>

        {/* Keep the momentum / Recent activity */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded-md" />
            <Skeleton className="h-5 w-36" />
          </div>
          <div className="space-y-2.5">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 border-b border-border-subtle last:border-0">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <span className="sr-only">Loading dashboard…</span>
    </div>
  );
}
