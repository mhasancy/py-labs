import { Skeleton } from "@/components/ui/skeleton";

export function PageLoading({ label = "Loading page" }: { label?: string }) {
  return (
    <div className="space-y-8" role="status" aria-label={label} aria-live="polite">
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-9 w-full max-w-lg" />
        <Skeleton className="h-5 w-full max-w-2xl" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="card space-y-4 p-5">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-8 w-1/3" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
      <span className="sr-only">{label}…</span>
    </div>
  );
}
