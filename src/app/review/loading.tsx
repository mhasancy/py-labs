import { Skeleton } from "@/components/ui/skeleton";

export default function ReviewLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading review session"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-60" />
        <Skeleton className="h-5 w-full max-w-xl" />
      </div>

      {/* 4 Leitner Stat Cards (grid gap-3 sm:grid-cols-2 xl:grid-cols-4) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-4 space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      {/* Leitner Spaced-Repetition Interactive Review Card Skeleton */}
      <div className="rounded-xl border border-border bg-card p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-28 rounded-full" />
          </div>
          <Skeleton className="h-4 w-24" />
        </div>

        <div className="space-y-3 py-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-7 w-full max-w-2xl" />
          <Skeleton className="h-5 w-3/4" />
        </div>

        {/* Answer Options Skeleton */}
        <div className="space-y-3 pt-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className="rounded-lg border border-border p-4 flex items-center gap-3"
            >
              <Skeleton className="h-5 w-5 rounded-full shrink-0" />
              <Skeleton className="h-4 w-full max-w-md" />
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="pt-4 flex items-center justify-between border-t border-border-subtle">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
      </div>

      <span className="sr-only">Loading review session…</span>
    </div>
  );
}
