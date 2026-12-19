import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

/** A list-shaped placeholder, so the overview's chart skeleton never stands in for this page (WP-29). */
export default function AdminRecoveryLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading recovery requests" aria-live="polite">
      <PageHeroSkeleton />
      <RowsSkeleton rows={6} />
      <span className="sr-only">Loading recovery requests…</span>
    </div>
  );
}
