import { Skeleton } from "@/components/ui/skeleton";

export default function ReferenceLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading reference library"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>

      {/* Search bar */}
      <Skeleton className="h-12 w-full rounded-xl" />

      {/* Letter groups */}
      <div className="space-y-6">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-6 w-10" />
            <div className="grid gap-2 sm:grid-cols-2">
              {Array.from({ length: 4 }, (_, j) => (
                <div
                  key={j}
                  className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5"
                >
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-4 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <span className="sr-only">Loading reference library…</span>
    </div>
  );
}
