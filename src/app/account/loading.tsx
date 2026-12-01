import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function AccountLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading account settings" aria-live="polite">
      <PageHeroSkeleton />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="grid gap-x-column gap-y-4 border-b border-border pb-group lg:grid-cols-[3fr_9fr]">
          <div className="space-y-2">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-5 w-full" />
          </div>
          <div className="max-w-xl space-y-4">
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
