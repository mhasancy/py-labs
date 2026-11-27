import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function FlashcardsLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-10"
      role="status"
      aria-label="Loading flashcards"
      aria-live="polite"
    >
      <PageHeroSkeleton panel />

      {/* Deck card */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-40 w-full rounded-lg" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
      </div>

      <span className="sr-only">Loading flashcards…</span>
    </div>
  );
}
