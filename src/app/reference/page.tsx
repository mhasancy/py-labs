import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Library, Search } from "lucide-react";
import { Badge, Button, Card, PageHeader, inputClass } from "@/components/ui";
import { REFERENCE, STATS } from "@/content";
import { PageVisitTracker } from "@/components/page-visit-tracker";

export const metadata: Metadata = {
  title: "Python Reference Library",
  description:
    "A searchable reference for Python built-ins and common methods, with runnable examples.",
};

const byLetter = new Map<string, (typeof REFERENCE)[number]["entries"]>();
for (const group of REFERENCE) {
  for (const entry of group.entries) {
    const letter = entry.name.slice(0, 1).toUpperCase();
    const existing = byLetter.get(letter);
    if (existing) {
      existing.push(entry);
    } else {
      byLetter.set(letter, [entry]);
    }
  }
}
const letters = [...byLetter.keys()].sort();

export default function ReferencePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader
        eyebrow="Standard Library & Built-ins"
        title="Python Reference Library"
        lead={`${STATS.referenceEntries} entries with plain-English explanations, signatures and runnable examples.`}
      />

      <form
        action="/search"
        className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center"
      >
        <label htmlFor="reference-search" className="sr-only">
          Search the reference
        </label>
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <input
            id="reference-search"
            name="q"
            type="search"
            className={`${inputClass} pl-9`}
            placeholder="Search functions, methods and topics"
            data-testid="input-search"
          />
        </div>
        <Button type="submit" size="md" className="h-10 px-4">
          Search
        </Button>
      </form>

      <section>
        <div className="mb-4 flex items-center gap-2">
          <Library size={18} className="text-primary-text" />
          <h2 className="text-xl font-semibold">Browse by group</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REFERENCE.map((group) => (
            <Link
              key={group.category}
              href={`/reference/${group.category}`}
              className="block"
            >
              <Card className="h-full space-y-3 transition-colors hover:border-primary-border">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{group.label}</h3>
                  <Badge tone="primary">{group.entries.length}</Badge>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {group.blurb}
                </p>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-primary-text">
                  Browse entries <ArrowRight size={15} />
                </span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section className="scroll-mt-20">
        <div className="mb-4">
          <h2 className="text-xl font-semibold">A–Z index</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Every entry, grouped by the first character of its name.
          </p>
        </div>
        <nav
          aria-label="Reference letter index"
          className="mb-5 flex flex-wrap gap-1.5"
        >
          {letters.map((letter) => (
            <a
              key={letter}
              href={`#letter-${letter}`}
              className="rounded-md border border-border bg-card px-2.5 py-1 text-sm font-medium text-primary-text hover:bg-accent"
            >
              {letter}
            </a>
          ))}
        </nav>
        <div className="space-y-7">
          {letters.map((letter) => {
            const entries = byLetter.get(letter) ?? [];
            return (
              <section
                key={letter}
                id={`letter-${letter}`}
                className="scroll-mt-20"
              >
                <h3 className="mb-2 text-lg font-semibold">{letter}</h3>
                <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                  {entries
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((entry) => {
                      const group = REFERENCE.find((item) =>
                        item.entries.some(
                          (itemEntry) => itemEntry.id === entry.id,
                        ),
                      );
                      return group ? (
                        <Link
                          key={`${group.category}-${entry.id}`}
                          href={`/reference/${group.category}/${entry.id}`}
                          className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:bg-accent"
                        >
                          <code className="truncate font-semibold text-primary-text">
                            {entry.name}
                          </code>
                          <span className="truncate text-xs text-muted-foreground">
                            {group.label}
                          </span>
                        </Link>
                      ) : null;
                    })}
                </div>
              </section>
            );
          })}
        </div>
      </section>
      <PageVisitTracker rewardKey="first_reference" />
    </div>
  );
}
