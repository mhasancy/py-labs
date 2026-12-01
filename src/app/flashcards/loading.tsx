import { Skeleton } from "@/components/ui/skeleton";

export default function FlashcardsLoading() {
  return (
    <div className="bench-fit" role="status" aria-label="Loading flashcards" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-x-block gap-y-3">
        <Skeleton className="h-12 w-60" />
        <Skeleton className="h-10 w-72 max-w-full" />
      </div>
      <div className="bench-work">
        <Skeleton className="h-full min-h-88 w-full rounded-lg" />
      </div>
      <Skeleton className="h-5 w-72 max-w-full" />
      <span className="sr-only">Loading flashcards…</span>
    </div>
  );
}
