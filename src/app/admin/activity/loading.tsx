import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function AdminActivityLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading recent activity" aria-live="polite">
      <PageHeroSkeleton />
      <RowsSkeleton rows={10} />
      <span className="sr-only">Loading recent activity…</span>
    </div>
  );
}
