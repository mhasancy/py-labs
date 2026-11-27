import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function ReferenceLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-12"
      role="status"
      aria-label="Loading reference library"
      aria-live="polite"
    >
      <PageHeroSkeleton panel />

      {/* Groups */}
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-8 rounded-full" />
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      </div>

      <span className="sr-only">Loading reference library…</span>
    </div>
  );
}
