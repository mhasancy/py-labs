import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function ReferenceLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading reference library" aria-live="polite">
      <PageHeroSkeleton />
      <div className="grid gap-x-column gap-y-4 lg:grid-cols-[3fr_9fr]">
        <Skeleton className="h-9 w-44" />
        <div className="grid gap-x-column sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="space-y-2 border-t border-border-subtle py-4">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-5 w-full" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading reference library…</span>
    </div>
  );
}
