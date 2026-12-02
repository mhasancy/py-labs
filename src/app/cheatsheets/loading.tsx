import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton } from "@/components/run-it";

export default function CheatSheetsLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading cheat sheets" aria-live="polite">
      <PageHeroSkeleton />
      <div className="border-b border-border-subtle">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="grid gap-x-column gap-y-2 border-t border-border-subtle py-3 pl-affix lg:grid-cols-[4fr_8fr]">
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-5 w-full max-w-lg" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading cheat sheets…</span>
    </div>
  );
}
