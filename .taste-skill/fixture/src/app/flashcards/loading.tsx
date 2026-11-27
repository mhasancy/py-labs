import { Skeleton } from "@/components/ui/skeleton";

export default function FlashcardsLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading flashcards"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-40 rounded-full" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>

      {/* Keyboard hint card */}
      <Skeleton className="h-16 w-full rounded-xl" />

      {/* Deck card */}
      <div className="rounded-xl border border-border bg-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-5 w-20" />
        </div>
        <Skeleton className="h-40 w-full rounded-lg" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
        </div>
      </div>

      <span className="sr-only">Loading flashcards…</span>
    </div>
  );
}
