import { PageHeroSkeleton } from "@/components/run-it";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading administration" aria-live="polite">
      <PageHeroSkeleton size="compact" />

      {/* Platform totals strip (eight figures, four per row from sm) */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="space-y-2 bg-background p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>

      {/* Signups, storage and activity charts */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </div>
        ))}
      </div>

      {/* Hardest quizzes, practice completion, most-viewed lessons */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-5 sm:p-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-2/3" />
          </div>
        ))}
      </div>

      <span className="sr-only">Loading administration…</span>
    </div>
  );
}
