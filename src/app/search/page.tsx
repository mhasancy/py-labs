import type { Metadata } from "next";
import Link from "@/components/link";
import { Search } from "lucide-react";
import { inlineCode } from "@/components/lesson/text";
import { Button, EmptyState, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import { searchContent, type SearchResult } from "@/content";

export const metadata: Metadata = {
  title: "Search",
  description: "Search PyLabs lessons, reference entries and cheat sheets.",
};

type SearchParams = Promise<{ q?: string | string[] }>;
const LABELS = {
  lesson: "Lessons",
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
  const groups = new Map<SearchResult["kind"], SearchResult[]>();
  for (const result of results) {
    groups.set(result.kind, [...(groups.get(result.kind) ?? []), result]);
  }

  return (
    <div className="page-stack">
      <section aria-labelledby="search-title" className="space-y-block">
        <h1 id="search-title" className="text-page">
          Find your next answer
        </h1>
        <form action="/search" className="flex gap-2">
          <label htmlFor="search-query" className="sr-only">
            Search PyLabs
          </label>
          <div className="relative min-w-0 flex-1">
            <Search
              size={20}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="search-query"
              name="q"
              type="search"
              defaultValue={query}
              className={cn(inputClass, "h-12 pl-affix text-base pointer-fine:h-12")}
              placeholder="Lists, print, try and except..."
              data-testid="input-search"
            />
          </div>
          <Button type="submit" className="h-14 px-panel text-base">
            Search
          </Button>
        </form>
      </section>

      {!query ? (
        <EmptyState title="Start with a topic" body="Enter a lesson title, a method name or a Python concept. Lessons, reference entries and cheat sheets are searched together." />
      ) : null}

      {query && results.length === 0 ? (
        <EmptyState
          title="No matches found"
          body={`Nothing matched “${query}”. Try a method name such as append or a topic such as dictionaries.`}
        />
      ) : null}

      {query && results.length > 0 ? (
        <section aria-labelledby="search-results" className="space-y-section">
          <h2 id="search-results" className="text-title" aria-live="polite">
            <span className="font-semibold tabular-nums text-foreground">{results.length}</span> result
            {results.length === 1 ? "" : "s"} for “{query}”
          </h2>
          {(["lesson", "reference", "cheatsheet"] as const).map((kind) => {
            const matches = groups.get(kind) ?? [];
            return matches.length ? (
              <section key={kind} aria-labelledby={`search-${kind}`} className="frame gap-y-2">
                <h3 id={`search-${kind}`} className="text-subtitle lg:col-span-3">
                  {LABELS[kind]} <span className="text-base font-normal tabular-nums text-muted-foreground">{matches.length}</span>
                </h3>
                <ul className="border-b border-border-subtle lg:col-span-9">
                  {matches.map((result) => (
                    <li key={`${result.kind}-${result.id}`} className="border-t border-border-subtle">
                      <Link href={result.href} className="row-link block py-3 hover:bg-muted">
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
