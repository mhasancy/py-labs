import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button, EmptyState, inputClass } from "@/components/ui";
import { PageHero } from "@/components/run-it";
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
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHero
        id="search-title"
        size="compact"
        eyebrow="Search"
        title="Find your next answer"
        lede="Search lessons, reference entries and cheat sheets."
      >
        <form action="/search" className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
          <label htmlFor="search-query" className="sr-only">
            Search PyLabs
          </label>
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              id="search-query"
              name="q"
              type="search"
              defaultValue={query}
              className={`${inputClass} pl-9`}
              placeholder="Search Python topics, such as lists or print"
              data-testid="input-search"
            />
          </div>
          <Button type="submit" className="press rounded-full px-5">
            Search
          </Button>
        </form>
      </PageHero>

      {!query ? (
        <EmptyState
          title="Start with a topic"
          body="Enter a lesson title, a method name or a Python concept."
        />
      ) : null}

      {query && results.length === 0 ? (
        <EmptyState
          title="No matches found"
          body={`Nothing matched “${query}”. Try a method name such as append or a topic such as dictionaries.`}
        />
      ) : null}

      {query && results.length > 0 ? (
        <section aria-labelledby="search-results" className="space-y-8">
          <h2 id="search-results" className="text-sm text-muted-foreground" aria-live="polite">
            <span className="font-mono font-medium tabular-nums text-foreground">{results.length}</span> result
            {results.length === 1 ? "" : "s"} for “{query}”
          </h2>
          {(["lesson", "reference", "cheatsheet"] as const).map((kind) => {
            const matches = groups.get(kind) ?? [];
            return matches.length ? (
              <section key={kind} aria-labelledby={`search-${kind}`} className="overflow-hidden rounded-xl border border-border bg-popover shadow-card">
                <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
                  <h3 id={`search-${kind}`} className="font-mono font-medium text-muted-foreground">
                    {LABELS[kind]}
                  </h3>
                  <span className="font-mono tabular-nums text-muted-foreground">{matches.length}</span>
                </div>
                <ul className="divide-y divide-border-subtle">
                  {matches.map((result) => {
                    return (
                      <li key={`${result.kind}-${result.id}`}>
                        <Link
                          href={result.href}
                          className="group block px-4 py-3 transition-colors duration-(--motion-quick) ease-crisp hover:bg-primary-subtle"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={cn("font-semibold", result.kind === "reference" ? "font-mono text-syn-def" : "text-foreground")}>
                              {result.title}
                            </span>
                            <span className="ml-auto text-xs text-muted-foreground">
                              {result.subtitle}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                            {result.snippet}
                          </p>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null;
          })}
        </section>
      ) : null}
    </div>
  );
}
