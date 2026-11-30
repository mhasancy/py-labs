import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function LeaderboardLoading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading leaderboard" aria-live="polite">
      <PageHeroSkeleton size="compact" panel />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Skeleton className="h-11 w-full max-w-xl" />
        <Skeleton className="h-10 w-full sm:w-72" />
      </div>
      <div className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-2.5 py-3">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-2 w-full" />
          </div>
        ))}
      </div>
      <RowsSkeleton rows={8} />
      <span className="sr-only">Loading leaderboard…</span>
    </div>
  );
}
