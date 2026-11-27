import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bookmark, Search } from "lucide-react";
import { Badge, Button, ButtonLink, EmptyState, inputClass } from "@/components/ui";
import { Eyebrow, PageHero } from "@/components/run-it";
import { cn } from "@/lib/utils";
import { getCheatSheet, getLesson, getReferenceEntry, searchContent, type SearchResult } from "@/content";
import { currentUser } from "@/lib/session";
import { lessonHref } from "@/lib/lesson-url";
import { listBookmarks } from "@/db/queries/learning";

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
  const lowerQuery = query.toLowerCase();

  const user = await currentUser();
  const userBookmarks = user ? await listBookmarks(user.id) : [];
  const bookmarkedTargetIds = new Set(userBookmarks.map((b) => b.targetId));

  const isBookmarkQuery =
    lowerQuery.includes("bookmark") ||
    lowerQuery.includes("saved") ||
    lowerQuery === "bookmarks" ||
    lowerQuery === "my bookmarks" ||
    lowerQuery === "saved items";

  const results = query ? await searchContent(query) : [];

  // If query is specifically about bookmarks, also surface all user bookmarked items
  const extraBookmarkResults: SearchResult[] = [];
  if (isBookmarkQuery && userBookmarks.length > 0) {
    for (const b of userBookmarks) {
      if (b.kind === "lesson") {
        const l = getLesson(b.targetId);
        if (l && !results.some((r) => r.id === l.id && r.kind === "lesson")) {
          extraBookmarkResults.push({
            kind: "lesson",
            id: l.id,
            href: lessonHref(l.id),
            title: l.title,
            subtitle: "Saved Lesson",
            haystack: l.title.toLowerCase(),
            score: 100,
            snippet: l.summary,
          });
        }
      } else if (b.kind === "reference") {
        const r = getReferenceEntry(b.targetId);
        if (r && !results.some((res) => res.id === r.entry.id && res.kind === "reference")) {
          extraBookmarkResults.push({
            kind: "reference",
            id: r.entry.id,
            href: `/reference/${r.group.category}/${r.entry.id}`,
            title: r.entry.name,
            subtitle: "Saved Reference",
            haystack: r.entry.name.toLowerCase(),
            score: 100,
            snippet: r.entry.summary,
          });
        }
      } else if (b.kind === "cheatsheet") {
        const s = getCheatSheet(b.targetId);
        if (s && !results.some((res) => res.id === s.moduleId && res.kind === "cheatsheet")) {
          extraBookmarkResults.push({
            kind: "cheatsheet",
            id: s.moduleId,
            href: `/cheatsheet/${s.moduleId}`,
            title: s.title,
            subtitle: "Saved Cheat Sheet",
            haystack: s.title.toLowerCase(),
            score: 100,
            snippet: s.intro,
          });
        }
      }
    }
  }

  const combinedResults = [...extraBookmarkResults, ...results];
  const groups = new Map<SearchResult["kind"], SearchResult[]>();
  for (const result of combinedResults) {
    groups.set(result.kind, [...(groups.get(result.kind) ?? []), result]);
  }

  const hasAnyMatches = isBookmarkQuery || combinedResults.length > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHero
        id="search-title"
        size="compact"
        eyebrow="Search"
        title="Find your next answer"
        lede="Search lessons, reference entries, cheat sheets, and your bookmarks."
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
              placeholder="Search Python topics or 'my bookmarks'..."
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
          body="Enter a lesson title, a method name, a Python concept, or 'bookmarks' to search."
        />
      ) : null}

      {query && !hasAnyMatches ? (
        <EmptyState
          title="No matches found"
          body={`Nothing matched “${query}”. Try a method name such as append, a topic such as dictionaries, or 'bookmarks'.`}
        />
      ) : null}

      {/* Surface Bookmarks feature card if user queries bookmark or saved */}
      {query && isBookmarkQuery ? (
        <section
          aria-labelledby="search-bookmarks"
          className="flex flex-col gap-4 rounded-xl border border-primary-border bg-primary-subtle p-5 sm:flex-row sm:items-center sm:justify-between"
          data-testid="search-feature-bookmarks"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-card text-primary-text">
              <Bookmark size={20} aria-hidden="true" />
            </span>
            <div>
              <Eyebrow>Your saved items</Eyebrow>
              <h2 id="search-bookmarks" className="mt-1 text-lg font-semibold text-foreground">
                My Bookmarks &amp; Saved Items
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                View and manage all your saved lessons, reference entries, and cheat sheets across sessions and devices.
              </p>
            </div>
          </div>
          <ButtonLink href="/bookmarks" size="sm" className="press shrink-0 rounded-full">
            Open Bookmarks <ArrowRight size={14} aria-hidden="true" />
          </ButtonLink>
        </section>
      ) : null}

      {query && combinedResults.length > 0 ? (
        <section aria-labelledby="search-results" className="space-y-8">
          <h2 id="search-results" className="text-sm text-muted-foreground" aria-live="polite">
            <span className="font-mono font-medium tabular-nums text-foreground">{combinedResults.length}</span> result
            {combinedResults.length === 1 ? "" : "s"} for “{query}”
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
                    const isSaved = bookmarkedTargetIds.has(result.id);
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
                            {isSaved ? (
                              <Badge tone="good" className="gap-1">
                                <Bookmark size={11} fill="currentColor" aria-hidden="true" /> Saved
                              </Badge>
                            ) : null}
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
