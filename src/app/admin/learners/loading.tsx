import { Skeleton } from "@/components/ui/skeleton";
import { Filter } from "lucide-react";

export default function AdminLearnersLoading() {
  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading learners management"
      aria-live="polite"
    >
      {/* Crumbs */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-24" />
        <span className="text-muted-foreground">/</span>
        <Skeleton className="h-4 w-20" />
      </div>

      {/* PageHeader */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-28 rounded-full" />
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
        <Skeleton className="h-9 w-36 rounded-lg shrink-0" />
      </div>

      {/* Learner Directory Table Card */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 space-y-4">
        {/* Top Header & Search Bar */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-semibold text-foreground">Learner Directory</h2>
              <span className="inline-flex items-center rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-semibold text-primary-text">
                <Skeleton className="h-3 w-16 bg-primary-subtle" />
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Instant search, filtering, and management for all registered accounts.
            </p>
          </div>

          {/* Search input placeholder skeleton */}
          <div className="w-full sm:w-80">
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        </div>

        {/* Filter Toolbar Skeleton */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border-subtle">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mr-1">
            <Filter size={14} className="text-muted-foreground" />
            <span>Filter:</span>
          </div>
          {/* Role pills */}
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 gap-1">
            <Skeleton className="h-6 w-16 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-md" />
          </div>
          {/* Status pills */}
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 gap-1">
            <Skeleton className="h-6 w-16 rounded-md" />
            <Skeleton className="h-6 w-14 rounded-md" />
            <Skeleton className="h-6 w-14 rounded-md" />
          </div>
          {/* Leaderboard pills */}
          <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 gap-1">
            <Skeleton className="h-6 w-14 rounded-md" />
            <Skeleton className="h-6 w-20 rounded-md" />
          </div>
        </div>

        {/* Real Table Structure Skeleton */}
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead className="border-b border-border bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-3 w-10 font-medium">SL</th>
                <th className="px-3 py-3 font-medium">Name</th>
                <th className="px-3 py-3 font-medium">Email</th>
                <th className="px-3 py-3 font-medium">Role</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Leaderboard</th>
                <th className="px-3 py-3 font-medium">XP</th>
                <th className="px-3 py-3 font-medium">Lessons</th>
                <th className="px-3 py-3 font-medium">Quiz Acc.</th>
                <th className="px-3 py-3 font-medium">Last Seen</th>
                <th className="px-3 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {Array.from({ length: 10 }, (_, i) => (
                <tr key={i} className="hover:bg-accent">
                  <td className="px-3 py-3 text-muted-foreground font-mono">
                    <Skeleton className="h-3.5 w-4" />
                  </td>
                  <td className="px-3 py-3">
                    <div className="space-y-1">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <Skeleton className="h-3.5 w-44" />
                  </td>
                  <td className="px-3 py-3">
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </td>
                  <td className="px-3 py-3">
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </td>
                  <td className="px-3 py-3">
                    <Skeleton className="h-5 w-12 rounded-full" />
                  </td>
                  <td className="px-3 py-3 font-mono">
                    <Skeleton className="h-4 w-12" />
                  </td>
                  <td className="px-3 py-3 font-mono">
                    <Skeleton className="h-4 w-10" />
                  </td>
                  <td className="px-3 py-3 font-mono">
                    <Skeleton className="h-4 w-12" />
                  </td>
                  <td className="px-3 py-3">
                    <Skeleton className="h-3.5 w-24" />
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Skeleton className="h-7 w-7 rounded-md" />
                      <Skeleton className="h-7 w-7 rounded-md" />
                      <Skeleton className="h-7 w-7 rounded-md" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Skeleton */}
        <div className="flex items-center justify-between pt-3 text-xs text-muted-foreground">
          <Skeleton className="h-4 w-40" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-md" />
            <Skeleton className="h-8 w-16 rounded-md" />
          </div>
        </div>
      </div>

      <span className="sr-only">Loading learners management…</span>
    </div>
  );
}
