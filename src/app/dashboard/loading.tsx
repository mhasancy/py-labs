import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton, StatStripSkeleton } from "@/components/run-it";

export default function DashboardLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard" aria-live="polite">
      <PageHeroSkeleton size="compact" panel />
      <Skeleton className="h-52 w-full rounded-lg" />
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-3 border-t-2 border-border pt-3">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-5 w-full" />
          </div>
        ))}
      </div>
      <StatStripSkeleton count={6} />
      <RowsSkeleton rows={5} />
      <span className="sr-only">Loading dashboard…</span>
    </div>
  );
}
