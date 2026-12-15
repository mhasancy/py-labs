import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function GuideLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading the guide" aria-live="polite">
      <PageHeroSkeleton />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="frame-xl gap-y-4">
          <Skeleton className="h-8 w-40 xl:col-span-3" />
          <div className="space-y-3 xl:col-span-9">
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
