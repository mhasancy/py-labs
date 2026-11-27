import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function CheatSheetsLoading() {
  return (
    <div
      className="mx-auto max-w-6xl space-y-10"
      role="status"
      aria-label="Loading cheat sheets"
      aria-live="polite"
    >
      <PageHeroSkeleton />
      <Skeleton className="h-24 w-full rounded-xl" />

      {/* 2-Column Cheat Sheet Cards Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="flex min-h-44 flex-col justify-between space-y-4 rounded-xl border border-border bg-card p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-5 w-12" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        ))}
      </div>

      <span className="sr-only">Loading cheat sheets…</span>
    </div>
  );
}
