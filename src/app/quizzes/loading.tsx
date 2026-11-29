import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function QuizzesLoading() {
  return (
    <div className="space-y-10" role="status" aria-label="Loading quizzes and examinations" aria-live="polite">
      <PageHeroSkeleton />
      <div className="grid gap-x-16 gap-y-4 lg:grid-cols-12">
        <Skeleton className="h-7 w-40 lg:col-span-4" />
        <RowsSkeleton rows={3} className="lg:col-span-8" />
      </div>
      <Skeleton className="h-11 w-full max-w-2xl" />
      <RowsSkeleton rows={8} />
      <span className="sr-only">Loading quizzes and examinations…</span>
    </div>
  );
}
