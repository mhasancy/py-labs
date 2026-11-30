import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton, StatStripSkeleton } from "@/components/run-it";

export default function AdminLoading() {
  return (
    <div className="space-y-12" role="status" aria-label="Loading administration" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <StatStripSkeleton count={8} />
      <div className="grid gap-x-10 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-40 w-full" />
          </div>
        ))}
      </div>
      <RowsSkeleton rows={4} />
      <span className="sr-only">Loading administration…</span>
    </div>
  );
}
