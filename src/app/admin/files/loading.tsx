import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

/** A list-shaped placeholder, so the overview's chart skeleton never stands in for this page (WP-29). */
export default function AdminFilesLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading files" aria-live="polite">
      <PageHeroSkeleton />
      <RowsSkeleton rows={6} />
      <span className="sr-only">Loading files…</span>
    </div>
  );
}
