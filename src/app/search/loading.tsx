import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function SearchLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading search" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <Skeleton className="h-12 w-full max-w-2xl" />
      <RowsSkeleton rows={5} />
      <span className="sr-only">Loading search…</span>
    </div>
  );
}
