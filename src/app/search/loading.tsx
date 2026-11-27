import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function SearchLoading() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-8"
      role="status"
      aria-label="Loading search"
      aria-live="polite"
    >
      <PageHeroSkeleton size="compact" />

      {/* Result windows */}
      <div className="space-y-6">
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border border-border bg-popover">
            <div className="border-b border-border-subtle px-4 py-2.5">
              <Skeleton className="h-3 w-24" />
            </div>
            {Array.from({ length: 3 }, (_, j) => (
              <div key={j} className="space-y-2 border-b border-border-subtle px-4 py-3 last:border-b-0">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        ))}
      </div>

      <span className="sr-only">Loading search…</span>
    </div>
  );
}
