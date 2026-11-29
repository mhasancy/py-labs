import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function FlashcardsLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading flashcards" aria-live="polite">
      <PageHeroSkeleton size="compact" />
      <Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-lg" />
      <div className="mx-auto flex w-full max-w-3xl justify-between">
        <Skeleton className="h-11 w-28" />
        <Skeleton className="h-11 w-36" />
        <Skeleton className="h-11 w-28" />
      </div>
      <span className="sr-only">Loading flashcards…</span>
    </div>
  );
}
