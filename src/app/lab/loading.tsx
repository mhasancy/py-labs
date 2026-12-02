import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function LabLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading the Lab" aria-live="polite">
      <PageHeroSkeleton panel />
      <Skeleton className="h-11 w-full max-w-2xl" />
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="frame gap-y-4 border-t border-border pt-group">
          <div className="space-y-2 lg:col-span-3">
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-5 w-full" />
          </div>
          <div className="space-y-px lg:col-span-9">
            {Array.from({ length: 4 }, (_, row) => (
              <div key={row} className="border-t border-border-subtle py-4">
                <Skeleton className="h-6 w-2/3" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <span className="sr-only">Loading the Lab…</span>
    </div>
  );
}
