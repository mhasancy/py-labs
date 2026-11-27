import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function NotificationsLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading notifications"
      aria-live="polite"
    >
      <PageHeroSkeleton panel />

      {/* Filter pills */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>

      {/* Notification items */}
      <div className="space-y-4">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <Skeleton className="h-5 w-32 rounded-md" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>

      <span className="sr-only">Loading notifications…</span>
    </div>
  );
}
