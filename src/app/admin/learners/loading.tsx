import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function AdminLearnersLoading() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading learners management" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-11 w-full lg:w-96" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-10 w-80" />
      </div>
      <RowsSkeleton rows={10} />
      <span className="sr-only">Loading learners management…</span>
    </div>
  );
}
