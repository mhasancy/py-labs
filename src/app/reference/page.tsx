import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Library, Search } from "lucide-react";
import { Badge, Button, inputClass } from "@/components/ui";
import { PageHero, SectionHead, Window } from "@/components/run-it";
import { REFERENCE, STATS } from "@/content";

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
    <div className="mx-auto max-w-6xl space-y-12">
      <PageHero
        id="reference-title"
        eyebrow="Standard Library & Built-ins"
        title="Python Reference Library"
        lede={`${STATS.referenceEntries} entries with plain-English explanations, signatures and runnable examples.`}
        panel={
          <Window label="search the reference" status={<Search size={14} className="text-primary-text" aria-hidden="true" />} tone="primary">
            <form action="/search" className="flex flex-col gap-3">
              <label htmlFor="reference-search" className="sr-only">
                Search the reference
              </label>
              <div className="relative min-w-0">
                <Search
                  size={16}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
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
              <Button type="submit" className="press rounded-full">
                Search
              </Button>
            </form>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-border-subtle pt-3 font-mono text-xs text-muted-foreground">
              <span>
                <span className="text-foreground">{REFERENCE.length}</span> groups
              </span>
              <span>
                <span className="text-foreground">{STATS.referenceEntries}</span> entries
              </span>
              <span>
                <span className="text-foreground">{letters.length}</span> letters
              </span>
            </p>
          </Window>
        }
      />

      <section aria-labelledby="reference-groups" className="space-y-6">
        <SectionHead
          id="reference-groups"
          eyebrow={
            <span className="inline-flex items-center gap-1.5">
              <Library size={13} aria-hidden="true" /> Groups
            </span>
          }
          title="Browse by group"
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {REFERENCE.map((group) => (
            <li key={group.category}>
              <Link
                href={`/reference/${group.category}`}
                className="group flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-colors duration-(--motion-quick) ease-crisp hover:border-primary-border"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{group.label}</h3>
                  <Badge tone="primary" className="font-mono">{group.entries.length}</Badge>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {group.blurb}
                </p>
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary-text">
                  Browse entries <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-(--motion-quick) ease-crisp group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="reference-index" className="space-y-6">
        <SectionHead
          id="reference-index"
          eyebrow="Index"
          title="A to Z"
          lede="Every entry, grouped by the first character of its name."
        />
        <nav
          aria-label="Reference letter index"
          className="flex flex-wrap gap-1.5"
        >
          {letters.map((letter) => (
            <a
              key={letter}
              href={`#letter-${letter}`}
              className="press rounded-full border border-border bg-card px-3 py-1 font-mono text-sm font-medium text-primary-text hover:border-primary-border hover:bg-primary-subtle"
            >
              {letter}
            </a>
          ))}
        </nav>
        <div className="space-y-8">
          {letters.map((letter) => {
            const entries = byLetter.get(letter) ?? [];
            return (
              <section
                key={letter}
                id={`letter-${letter}`}
                aria-labelledby={`letter-${letter}-head`}
                className="scroll-mt-20"
              >
                <h3 id={`letter-${letter}-head`} className="mb-3 border-b border-border-subtle pb-2 font-mono text-lg font-semibold text-primary-text">
                  {letter}
                </h3>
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
                          className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm hover:border-primary-border hover:bg-primary-subtle"
                        >
                          <code className="truncate font-semibold text-syn-def">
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
    </div>
  );
}
