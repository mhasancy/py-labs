import { cn } from "@/lib/utils";

export function DashboardSectionSkeleton({ title, className }: { title: string; className?: string }) {
  return (
    <div className={cn("min-h-48", className)} aria-busy="true" aria-label={title}>
      <h2 className="text-title">{title}</h2>
      <p className="sr-only" role="status">Loading {title.toLowerCase()}.</p>
      <div aria-hidden="true" className="mt-block space-y-3 motion-safe:animate-pulse">
        <div className="h-4 w-2/3 rounded-sm bg-muted" />
        <div className="h-16 rounded-sm bg-muted" />
      </div>
    </div>
  );
}
