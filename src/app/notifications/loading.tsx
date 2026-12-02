import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function NotificationsLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading notifications" aria-live="polite">
      <PageHeroSkeleton />
      <RowsSkeleton rows={6} />
      <span className="sr-only">Loading notifications…</span>
    </div>
  );
}
