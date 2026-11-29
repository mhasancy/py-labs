import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function NotificationsLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading notifications" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <RowsSkeleton rows={6} />
      <span className="sr-only">Loading notifications…</span>
    </div>
  );
}
