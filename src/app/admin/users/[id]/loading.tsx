import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton, StatStripSkeleton } from "@/components/run-it";

export default function AdminUserLoading() {
  return (
    <div className="space-y-12" role="status" aria-label="Loading learner profile" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <StatStripSkeleton count={6} />
      <Skeleton className="h-40 w-full" />
      <div className="grid gap-x-12 gap-y-12 xl:grid-cols-2">
        <RowsSkeleton rows={6} />
        <RowsSkeleton rows={6} />
      </div>
      <span className="sr-only">Loading learner profile…</span>
    </div>
  );
}
