import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function ReviewLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-10"
      role="status"
      aria-label="Loading review session"
      aria-live="polite"
    >
      <PageHeroSkeleton panel />

      {/* Stat strip */}
      <Skeleton className="h-24 w-full rounded-xl" />

      {/* Review card */}
      <div className="space-y-6 rounded-xl border border-border bg-card p-6 sm:p-8">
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

        {/* Answer options */}
        <div className="space-y-3 pt-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-border p-4">
              <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-full max-w-md" />
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between border-t border-border-subtle pt-4">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-32 rounded-full" />
        </div>
      </div>

      <span className="sr-only">Loading review session…</span>
    </div>
  );
}
