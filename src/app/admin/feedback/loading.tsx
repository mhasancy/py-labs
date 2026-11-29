import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function AdminFeedbackLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading feedback" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid gap-x-10 gap-y-4 border-b border-border-subtle pb-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <div className="space-y-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-4 w-28" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-5 w-full max-w-3xl" />
            <Skeleton className="h-5 w-2/3 max-w-2xl" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading feedback…</span>
    </div>
  );
}
