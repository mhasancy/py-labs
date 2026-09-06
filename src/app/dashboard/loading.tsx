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

      {/* 2-Column Section: Daily Goal & Activity Heatmap */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Daily Goal Card Skeleton */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded-md" />
            <Skeleton className="h-6 w-28" />
          </div>
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-9 w-24" />
              <Skeleton className="h-4 w-44" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>

        {/* Activity Heatmap Card Skeleton */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-5 rounded-md" />
              <Skeleton className="h-6 w-24" />
            </div>
            <Skeleton className="h-4 w-32" />
          </div>
          {/* Heatmap dot matrix skeleton */}
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 overflow-hidden py-1">
            {Array.from({ length: 84 }, (_, i) => (
              <Skeleton key={i} className="h-3 w-3 rounded-xs" />
            ))}
          </div>
        </div>
      </div>

      {/* Course Next Up & Recent Activity Section */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-full" />
          <div className="flex items-center justify-between pt-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <Skeleton className="h-5 w-32" />
          <div className="space-y-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <span className="sr-only">Loading dashboard…</span>
    </div>
  );
}
