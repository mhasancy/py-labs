import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function ReviewLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading review session" aria-live="polite">
      <PageHeroSkeleton />
      <Skeleton className="h-12 w-full max-w-2xl" />
      <Skeleton className="h-72 w-full max-w-3xl rounded-lg" />
      <span className="sr-only">Loading review session…</span>
    </div>
  );
}
