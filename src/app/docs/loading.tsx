import { PageHeroSkeleton } from "@/components/run-it";
import { Skeleton } from "@/components/ui/skeleton";

export default function DocsLoading() {
  return (
    <div className="w-full space-y-10" role="status" aria-label="Loading documentation" aria-live="polite">
      <PageHeroSkeleton panel />

      <div className="items-start gap-8 lg:grid lg:grid-cols-12">
        {/* Contents window */}
        <Skeleton className="hidden h-96 rounded-xl lg:col-span-4 lg:block xl:col-span-3" />

        {/* Section cards */}
        <div className="space-y-8 lg:col-span-8 xl:col-span-9">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-8">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-7 w-72 max-w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
          ))}
        </div>
      </div>

      <span className="sr-only">Loading documentation…</span>
    </div>
  );
}
