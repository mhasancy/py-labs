import { Skeleton } from "@/components/ui/skeleton";
import { PageHeroSkeleton, RowsSkeleton } from "@/components/run-it";

export default function QuizzesLoading() {
  return (
    <div className="page-stack" role="status" aria-label="Loading quizzes and exams" aria-live="polite">
      <PageHeroSkeleton panel />
      <div className="grid gap-x-column gap-y-group md:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-56 w-full rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-11 w-full max-w-2xl" />
      <RowsSkeleton rows={8} />
      <span className="sr-only">Loading quizzes and exams…</span>
    </div>
  );
}
