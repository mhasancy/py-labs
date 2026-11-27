import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function PlaygroundLoading() {
  return (
    <div
      className="mx-auto max-w-7xl space-y-4"
      role="status"
      aria-label="Loading playground"
      aria-live="polite"
    >
      <PageHeroSkeleton size="compact" />

      {/* Editor / terminal split */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
        <div className="space-y-2 rounded-xl border border-border bg-card p-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
      </div>

      <span className="sr-only">Loading playground…</span>
    </div>
  );
}
