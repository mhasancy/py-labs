import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  inputClass,
} from "@/components/ui";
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
  const results = query ? searchContent(query) : [];
  const groups = new Map<SearchResult["kind"], SearchResult[]>();
  for (const result of results)
    groups.set(result.kind, [...(groups.get(result.kind) ?? []), result]);

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeader
        eyebrow="Search"
        title="Find your next answer"
        lead="Search lessons, reference entries and cheat sheets from one place."
      />
      <form
        action="/search"
        className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
      >
        <label htmlFor="search-query" className="sr-only">
          Search PyLabs
        </label>
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-fg"
          />
          <input
            id="search-query"
            name="q"
            type="search"
            defaultValue={query}
            className={`${inputClass} pl-9`}
            placeholder="Search Python topics, e.g. append or while loop"
            data-testid="input-search"
          />
        </div>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover"
        >
          Search
        </button>
      </form>

      {!query ? (
        <EmptyState
          title="Start with a topic"
          body="Enter a lesson title, a method name or a Python concept to search the course."
        />
      ) : null}
      {query && results.length === 0 ? (
        <EmptyState
          title="No matches found"
          body={`Nothing matched “${query}”. Try a method name such as append or a topic such as dictionaries.`}
        />
      ) : null}
      {query && results.length > 0 ? (
        <>
          <p className="text-sm text-muted-fg">
            <span className="font-medium text-fg">{results.length}</span> result
            {results.length === 1 ? "" : "s"} for “{query}”
          </p>
          <div className="space-y-7">
            {(["lesson", "reference", "cheatsheet"] as const).map((kind) => {
              const matches = groups.get(kind) ?? [];
              return matches.length ? (
                <section key={kind}>
                  <h2 className="mb-3 text-xl font-semibold">{LABELS[kind]}</h2>
                  <div className="space-y-2">
                    {matches.map((result) => (
                      <Link
                        key={`${result.kind}-${result.id}`}
                        href={result.href}
                        className="block"
                      >
                        <Card className="transition-colors hover:border-primary/45">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone="primary">{result.kind}</Badge>
                            <h3 className="font-semibold">{result.title}</h3>
                            <span className="ml-auto text-xs text-muted-fg">
                              {result.subtitle}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-muted-fg">
                            {result.snippet}
                          </p>
                        </Card>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null;
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
