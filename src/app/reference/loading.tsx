import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function ReferenceLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading reference library" aria-live="polite">
      <PageHeroSkeleton />
      <div className="frame gap-y-4">
        <Skeleton className="h-9 w-44 lg:col-span-3" />
        <div className="grid gap-x-column sm:grid-cols-2 lg:col-span-9">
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
