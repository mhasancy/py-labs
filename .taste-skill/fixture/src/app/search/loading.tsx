import { Skeleton } from "@/components/ui/skeleton";

export default function SearchLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading search"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>

      {/* Search input */}
      <Skeleton className="h-12 w-full rounded-xl" />

      {/* Result groups */}
      <div className="space-y-6">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-5 w-28" />
            {Array.from({ length: 3 }, (_, j) => (
              <div
                key={j}
                className="rounded-lg border border-border bg-card p-3 space-y-2"
              >
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3.5 w-full" />
              </div>
            ))}
          </div>
        ))}
      </div>

      <span className="sr-only">Loading search…</span>
    </div>
  );
}
