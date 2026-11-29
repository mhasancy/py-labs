import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function DocsLoading() {
  return (
    <div className="space-y-12" role="status" aria-label="Loading documentation" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="grid gap-x-16 gap-y-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <Skeleton className="h-8 w-40" />
          <div className="space-y-3">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-11/12" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading documentation…</span>
    </div>
  );
}
