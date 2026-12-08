import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function GuideLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading the guide" aria-live="polite">
      <PageHeroSkeleton />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid gap-x-column gap-y-4 lg:grid-cols-[3fr_9fr]">
          <Skeleton className="h-8 w-40" />
          <div className="space-y-3">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-11/12" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading the guide…</span>
    </div>
  );
}
