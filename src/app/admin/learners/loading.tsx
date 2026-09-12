import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLearnersLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading learners management"
      aria-live="polite"
    >
      {/* Crumbs */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-24" />
        <span className="text-muted-fg/40">/</span>
        <Skeleton className="h-4 w-20" />
      </div>

      {/* PageHeader */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg shrink-0" />
      </div>

      {/* Table Card */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
        {/* Search bar skeleton */}
        <div className="flex gap-3">
          <Skeleton className="h-10 flex-1 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>

        {/* Table rows skeleton */}
        <div className="space-y-2 pt-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-4 rounded-lg border border-border/60 p-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                <div className="space-y-1">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <div className="flex items-center gap-4 shrink-0">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <span className="sr-only">Loading learners management…</span>
    </div>
  );
}
