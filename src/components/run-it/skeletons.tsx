import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Rows between rules, at the height the real rows take, so nothing jumps when they arrive. */
export function RowsSkeleton({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("border-b border-border-subtle", className)}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-block border-t border-border-subtle py-4">
          <Skeleton className="h-6 w-full max-w-80" />
          <Skeleton className="ml-auto h-5 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** The figures row (`StatStrip`) while it loads. */
export function StatStripSkeleton({ count }: { count: number }) {
  return (
    <div className={cn("grid grid-cols-2 gap-px border-y border-border", count >= 7 ? "sm:grid-cols-4" : count === 6 ? "lg:grid-cols-6" : count === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3")}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-2 py-3 pr-4">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-7 w-14" />
        </div>
      ))}
    </div>
  );
}
