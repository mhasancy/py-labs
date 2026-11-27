import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function FilesLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-10"
      role="status"
      aria-label="Loading drive"
      aria-live="polite"
    >
      <PageHeroSkeleton panel />

      {/* Uploader */}
      <div className="space-y-5">
        <Skeleton className="h-8 w-40" />
        <div className="flex min-h-40 flex-col items-center justify-center space-y-3 rounded-xl border-2 border-dashed border-border p-8">
          <Skeleton className="h-10 w-10 rounded-full" />
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>

      {/* Files list */}
      <div className="space-y-5">
        <Skeleton className="h-8 w-36" />
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <Skeleton className="h-9 w-full max-w-xs rounded-lg" />
          <div className="divide-y divide-border-subtle">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-8 w-20 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <span className="sr-only">Loading drive…</span>
    </div>
  );
}
