import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function AdminActivityLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading recent activity" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <RowsSkeleton rows={10} />
      <span className="sr-only">Loading recent activity…</span>
    </div>
  );
}
