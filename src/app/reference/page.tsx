import type { Metadata } from "next";
import Link from "@/components/link";
import { Search } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import { PageHero } from "@/components/run-it";
import { REFERENCE, STATS } from "@/content";

export const metadata: Metadata = {
  title: "Python reference library",
  description:
    "A free Python reference: every built-in function and the methods of str, list, dict, set, tuple and files, each with syntax and an example you can run.",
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
    <div className="page-stack">
      <PageHero
        id="reference-title"
        title="Python reference library"
        lede={`${STATS.referenceEntries} built-ins and methods, each with a plain-English explanation, its signature and an example you can run.`}
        panel={
          <form action="/search" className="flex gap-2">
            <label htmlFor="reference-search" className="sr-only">
              Search the reference
            </label>
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="reference-search"
                name="q"
                type="search"
                className={`${inputClass} pl-affix`}
                placeholder="Functions, methods, topics"
                data-testid="input-search"
              />
            </div>
            <Button type="submit">
              Search
            </Button>
          </form>
        }
      />

      <section aria-labelledby="reference-groups" className="frame gap-y-4">
        <h2 id="reference-groups" className="text-title lg:col-span-3">
          Browse
          <br className="max-lg:hidden" /> by group
        </h2>
        <ul className="grid gap-x-column border-b border-border-subtle sm:grid-cols-2 lg:col-span-9">
          {REFERENCE.map((group) => (
            <li key={group.category} className="border-t border-border-subtle">
              <Link href={`/reference/${group.category}`} className="row-link block h-full py-3 hover:bg-muted">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-item">{group.label}</h3>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{group.entries.length} entries</span>
                </div>
                <p className="text-base text-muted-foreground">{group.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="reference-index" className="frame gap-y-block">
        <div className="lg:reader-rail lg:col-span-3 lg:self-start">
          <h2 id="reference-index" className="text-title">
            A to Z
          </h2>
          <nav aria-label="Reference letter index" className="mt-3 flex flex-wrap gap-1">
            {letters.map((letter) => (
              <a
                key={letter}
                href={`#letter-${letter}`}
                className="tap inline-flex size-10 items-center justify-center rounded-md border border-input font-mono text-base font-semibold hover:border-foreground hover:bg-muted"
              >
                {letter}
              </a>
            ))}
          </nav>
        </div>
        <div className="min-w-0 lg:col-span-9">
          {letters.map((letter) => {
            const entries = byLetter.get(letter) ?? [];
            return (
              <section
                key={letter}
                id={`letter-${letter}`}
                aria-labelledby={`letter-${letter}-head`}
                className="grid scroll-mt-20 gap-x-block border-t border-border py-4 sm:grid-cols-[3rem_minmax(0,1fr)]"
              >
                <h3 id={`letter-${letter}-head`} className="text-subtitle">
                  {letter}
                </h3>
                <ul className="grid gap-x-column sm:grid-cols-2 2xl:grid-cols-3">
                  {entries
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((entry) => {
                      const group = REFERENCE.find((item) => item.entries.some((itemEntry) => itemEntry.id === entry.id));
                      return group ? (
                        <li key={`${group.category}-${entry.id}`}>
                          <Link
                            href={`/reference/${group.category}/${entry.id}`}
                            className="row-link flex min-h-10 min-w-0 items-center justify-between gap-3 hover:bg-muted"
                          >
                            <code className="min-w-0 py-1 text-base font-semibold sm:whitespace-nowrap max-sm:wrap-anywhere text-primary-text">{entry.name}</code>
                            <span className="min-w-0 truncate text-sm text-muted-foreground">{group.label}</span>
                          </Link>
                        </li>
                      ) : null;
                    })}
                </ul>
              </section>
            );
          })}
        </div>
      </section>
    </div>
  );
}
