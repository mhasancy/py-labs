import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

export function DashboardSectionSkeleton({ title, className }: { title: string; className?: string }) {
  return (
    <Card className={cn("min-h-48 p-5 sm:p-6", className)} aria-busy="true" aria-label={title}>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="sr-only" role="status">Loading {title.toLowerCase()}.</p>
      <div aria-hidden="true" className="mt-5 space-y-3 motion-safe:animate-pulse">
        <div className="h-4 w-2/3 rounded bg-bg-subtle" />
        <div className="h-16 rounded bg-bg-subtle" />
      </div>
    </Card>
  );
}
