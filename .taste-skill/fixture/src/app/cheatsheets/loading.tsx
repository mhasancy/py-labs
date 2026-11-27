import { Skeleton } from "@/components/ui/skeleton";

export default function CheatSheetsLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading cheat sheets"
      aria-live="polite"
    >
      {/* PageHeader Skeleton */}
      <div className="space-y-2">
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>

      {/* 2-Column Cheat Sheet Cards Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-5 space-y-4 flex flex-col justify-between min-h-[170px]"
          >
            <div className="flex items-start justify-between gap-3">
              <Skeleton className="h-6 w-6 rounded-md" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
            <div className="mt-auto pt-2 flex items-center justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-3.5 w-14" />
            </div>
          </div>
        ))}
      </div>

      <span className="sr-only">Loading cheat sheets…</span>
    </div>
  );
}
