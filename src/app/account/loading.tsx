import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function AccountLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading account settings" aria-live="polite">
      <PageHeroSkeleton />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="frame gap-y-4 border-b border-border pb-group lg:gap-x-section">
          <div className="space-y-2 lg:col-span-4">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-5 w-full" />
          </div>
          <div className="max-w-xl space-y-4 lg:col-span-8">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-36" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading account settings…</span>
    </div>
  );
}
