import type { Metadata } from "next";
import Link from "@/components/link";
import { Search, SearchX } from "lucide-react";
import { inlineCode } from "@/components/lesson/text";
import { Button, EmptyState, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import { searchContent, type SearchResult } from "@/content";
import { guideEntries } from "@/lib/guide/entries";
import { featureSearch } from "@/lib/guide/feature-search";
import { guideLimits } from "@/lib/guide/limits";

export const metadata: Metadata = {
  title: "Search",
  description: "Search PyLabs lessons, Labs, quizzes, reference entries and cheat sheets.",
  // Matches the middleware's X-Robots-Tag (NOINDEX_PATH_PREFIXES), so the two signals agree.
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ q?: string | string[] }>;
const LABELS = {
  lesson: "Lessons",
  lab: "Labs",
  quiz: "Quizzes",
  reference: "Reference",
  cheatsheet: "Cheat sheets",
} as const;

/** A piece of text can start or end inside a pair of backticks: the one left over is not shown. */
function excerptText(snippet: string) {
  const ticks = snippet.split("`").length - 1;
  const last = snippet.lastIndexOf("`");
  return inlineCode(ticks % 2 === 1 ? snippet.slice(0, last) + snippet.slice(last + 1) : snippet);
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { q: value } = await searchParams;
  const query = typeof value === "string" ? value.trim() : "";

  const results = query ? await searchContent(query) : [];
  const features = query ? featureSearch(query, guideEntries(guideLimits())) : [];
  const groups = new Map<SearchResult["kind"], SearchResult[]>();
  for (const result of results) {
    groups.set(result.kind, [...(groups.get(result.kind) ?? []), result]);
  }

  return (
    <div className="space-y-10">
      {/* Spacing as on staging (owner, 2026-12-01): 40px between blocks, not the page-stack rhythm. */}
      <section aria-labelledby="search-title" className="space-y-4">
        <h1 id="search-title" className="text-page">
          Find your next answer
        </h1>
        <form action="/search" className="flex gap-2">
          <label htmlFor="search-query" className="sr-only">
            Search PyLabs
          </label>
          <div className="relative min-w-0 flex-1">
            <Search
              className="size-5 pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="search-query"
              name="q"
              type="search"
              defaultValue={query}
              // The staging field (owner, 2026-12-01): as tall as the button, larger text, the soft edge.
              className={cn(inputClass, "h-14 border-border pl-12 text-lg pointer-fine:h-14")}
              placeholder="Lists, print, try and except..."
              data-testid="input-search-page"
            />
          </div>
          <Button type="submit" className="h-14 px-panel text-base">
            Search
          </Button>
        </form>
      </section>

      {!query ? (
        <EmptyState icon={Search} title="Start with a topic" body="Enter a lesson title, a method name or a Python concept. Lessons, Labs, quizzes, reference entries and cheat sheets are searched together." />
      ) : null}

      {features.length > 0 ? (
        <section aria-labelledby="search-features" className="space-y-2">
          <h2 id="search-features" className="text-title">
            Parts of PyLabs
          </h2>
          <ul className="border-b border-border-subtle">
            {features.map((hit) => (
              <li key={hit.id} className="border-t border-border-subtle">
                <Link href={hit.href} className="row-link block py-4 hover:bg-muted">
                  <span className="text-item">{hit.title}</span>
                  <span className="measure mt-0.5 line-clamp-3 block text-base text-muted-foreground">{hit.what}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {query && results.length === 0 && features.length > 0 ? (
        <p className="text-base text-muted-foreground" data-testid="text-no-lesson-matches">
          No lessons, Labs or reference entries matched “{query}”.
        </p>
      ) : null}

      {query && results.length === 0 && features.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matches found"
          body={`Nothing matched “${query}”. Try a method name such as append or a topic such as dictionaries.`}
          action={<Link href="/guide" className="text-link">Looking for a part of PyLabs? Open the guide.</Link>}
        />
      ) : null}

      {query && results.length > 0 ? (
        <section aria-labelledby="search-results" className="space-y-10">
          <h2 id="search-results" className="text-title" aria-live="polite">
            <span className="font-semibold tabular-nums text-foreground">{results.length}</span> result
            {results.length === 1 ? "" : "s"} for “{query}”
          </h2>
          {(["lesson", "lab", "quiz", "reference", "cheatsheet"] as const).map((kind) => {
            const matches = groups.get(kind) ?? [];
            return matches.length ? (
              <section key={kind} aria-labelledby={`search-${kind}`} className="grid gap-x-16 gap-y-2 lg:grid-cols-[12rem_minmax(0,1fr)]">
                <h3 id={`search-${kind}`} className="text-subtitle">
                  {LABELS[kind]} <span className="text-base font-normal tabular-nums text-muted-foreground">{matches.length}</span>
                </h3>
                <ul className="border-b border-border-subtle">
                  {matches.map((result) => (
                    <li key={`${result.kind}-${result.id}`} className="border-t border-border-subtle">
                      <Link href={result.href} className="row-link block py-4 hover:bg-muted">
                        <span className="flex flex-wrap items-baseline gap-x-4">
                          <span className={cn("text-item", result.kind === "reference" ? "font-mono text-syn-def" : null)}>
                            {result.title}
                          </span>
                          <span className="text-sm text-muted-foreground">{result.subtitle}</span>
                        </span>
                        <span className="measure mt-0.5 line-clamp-2 text-base text-muted-foreground">{excerptText(result.snippet)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null;
          })}
        </section>
      ) : null}
    </div>
  );
}
