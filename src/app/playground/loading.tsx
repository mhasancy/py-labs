import { Skeleton } from "@/components/ui/skeleton";

export default function PlaygroundLoading() {
  return (
    <div className="bench-wide" role="status" aria-label="Loading playground" aria-live="polite">
      <div className="mb-2 flex h-10 items-center justify-between">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-48" />
      </div>
      {/* Editor and terminal, at the size the workspace takes. */}
      <div className="playground-row flex flex-col lg:flex-row">
        <Skeleton className="flex-[63] rounded-lg max-lg:rounded-b-none lg:rounded-r-none" />
        <div className="flex-[37] rounded-lg border border-border max-lg:rounded-t-none lg:rounded-l-none" />
      </div>
      <span className="sr-only">Loading playground…</span>
    </div>
  );
}
