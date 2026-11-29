import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function FilesLoading() {
  return (
    <div className="space-y-10" role="status" aria-label="Loading drive" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <Skeleton className="h-28 w-full rounded-lg" />
      <div className="space-y-3">
        <Skeleton className="h-7 w-40" />
        <RowsSkeleton rows={5} />
      </div>
      <span className="sr-only">Loading drive…</span>
    </div>
  );
}
