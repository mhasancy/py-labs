import { Skeleton } from "@/components/ui/skeleton";

export default function CourseLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading course curriculum"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-32 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
      </div>

      {/* Course Progress Card Skeleton */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-2.5 w-full rounded-full" />
      </div>

      {/* 6 Module Cards Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card overflow-hidden flex flex-col justify-between"
          >
            {/* Module Card Header */}
            <div className="border-b border-border p-5 sm:p-6 bg-gradient-to-r from-card to-bg-subtle/30 space-y-3">
              <div className="flex items-start gap-3">
                <Skeleton className="h-11 w-11 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-6 w-44" />
                    <Skeleton className="h-8 w-16 rounded-md" />
                  </div>
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-4/5" />
                </div>
              </div>
            </div>

            {/* Module Lessons List Skeleton */}
            <div className="p-5 sm:p-6 space-y-2.5 flex-1">
              {Array.from({ length: 4 }, (_, j) => (
                <div key={j} className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-4 w-4 rounded-full" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                  <Skeleton className="h-3.5 w-12" />
                </div>
              ))}
            </div>

            {/* Module Card Footer */}
            <div className="border-t border-border p-4 bg-bg-subtle/40 flex items-center justify-between">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-8 w-24 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      <span className="sr-only">Loading course curriculum…</span>
    </div>
  );
}
