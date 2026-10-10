import { Skeleton } from "@/components/ui/skeleton";

export default function AdminUserDetailLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading learner profile"
      aria-live="polite"
    >
      {/* Crumbs */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-24" />
        <span className="text-muted-foreground">/</span>
        <Skeleton className="h-4 w-16" />
        <span className="text-muted-foreground">/</span>
        <Skeleton className="h-4 w-32" />
      </div>

      {/* PageHeader */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-8 w-60" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-9 w-28 rounded-lg shrink-0" />
      </div>

      {/* 4 Stat Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-4 space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      {/* Learning Activity 120-day heatmap (Full width) */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded-md" />
            <div className="space-y-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-4 w-24" />
        </div>
        {/* Heatmap grid */}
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

      {/* 2-Column: Recent Activity (left) vs Quizzes & Exercises (right) */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Left: Recent Activity */}
        <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-border pb-4">
            <Skeleton className="h-5 w-5 rounded-md" />
            <div className="space-y-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="rounded-lg border border-border-subtle bg-background p-3 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
          </div>
        </div>

        {/* Right: Recent Quizzes & Exercises */}
        <div className="space-y-6">
          {/* Quizzes */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-4">
              <Skeleton className="h-5 w-5 rounded-md" />
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="rounded-lg border border-border-subtle bg-background p-3 space-y-2">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-12" />
                  </div>
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
          </div>

          {/* Exercises */}
          <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-border pb-4">
              <Skeleton className="h-5 w-5 rounded-md" />
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="rounded-lg border border-border-subtle bg-background p-3 space-y-2">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-12" />
                  </div>
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Storage and Shared Files (Full width) */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <Skeleton className="h-5 w-5 rounded-md" />
          <div className="space-y-1">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
        </div>
        <div className="space-y-2">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border border-border-subtle p-3">
              <div className="space-y-1">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-8 w-20 rounded-md" />
            </div>
          ))}
        </div>
      </div>

      {/* Sessions and Access (Full width with 2 columns) */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-border pb-4">
          <Skeleton className="h-5 w-5 rounded-md" />
          <div className="space-y-1">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-52" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 2 }, (_, i) => (
            <div key={i} className="rounded-lg border border-border-subtle p-3 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-44" />
              <Skeleton className="h-3 w-28" />
            </div>
          ))}
        </div>
      </div>

      <span className="sr-only">Loading learner profile…</span>
    </div>
  );
}
