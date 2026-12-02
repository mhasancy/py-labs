import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function SearchLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading search" aria-live="polite">
      <PageHeroSkeleton />
      <Skeleton className="h-12 w-full max-w-2xl" />
      <RowsSkeleton rows={5} />
      <span className="sr-only">Loading search…</span>
    </div>
  );
}
