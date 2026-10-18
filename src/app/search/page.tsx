import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  inputClass,
} from "@/components/ui";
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
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeader
        eyebrow="Search"
        title="Find your next answer"
        lead="Search lessons, reference entries, cheat sheets, and your bookmarks."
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
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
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
        <Button type="submit" size="md" className="h-10 px-4">
          Search
        </Button>
      </form>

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
        <section className="rounded-xl border border-primary-border bg-primary-subtle p-4 sm:p-5" data-testid="search-feature-bookmarks">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-subtle text-primary-text">
                <Bookmark size={20} />
              </span>
              <div>
                <Badge tone="primary" className="mb-1">Platform Feature</Badge>
                <h3 className="text-lg font-semibold text-foreground">
                  <Link href="/bookmarks" className="hover:underline">
                    My Bookmarks &amp; Saved Items
                  </Link>
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  View and manage all your saved lessons, reference entries, and cheat sheets across sessions and devices.
                </p>
              </div>
            </div>
            <Link
              href="/bookmarks"
              className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary transition-colors"
            >
              Open Bookmarks
            </Link>
          </div>
        </section>
      ) : null}

      {query && combinedResults.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{combinedResults.length}</span> result
            {combinedResults.length === 1 ? "" : "s"} for “{query}”
          </p>
          <div className="space-y-7">
            {(["lesson", "reference", "cheatsheet"] as const).map((kind) => {
              const matches = groups.get(kind) ?? [];
              return matches.length ? (
                <section key={kind}>
                  <h2 className="mb-3 text-xl font-semibold">{LABELS[kind]}</h2>
                  <div className="space-y-2">
                    {matches.map((result) => {
                      const isSaved = bookmarkedTargetIds.has(result.id);
                      return (
                        <Link
                          key={`${result.kind}-${result.id}`}
                          href={result.href}
                          className="block"
                        >
                          <Card className="transition-colors hover:border-primary-border">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone="primary">{result.kind}</Badge>
                              {isSaved ? (
                                <Badge tone="good" className="gap-1">
                                  <Bookmark size={11} fill="currentColor" /> Saved
                                </Badge>
                              ) : null}
                              <h3 className="font-semibold">{result.title}</h3>
                              <span className="ml-auto text-xs text-muted-foreground">
                                {result.subtitle}
                              </span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                              {result.snippet}
                            </p>
                          </Card>
                        </Link>
                      );
                    })}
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
