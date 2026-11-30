import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/link";
import { CodeCard } from "@/components/code";
import { CodeWindow, SectionHead } from "@/components/run-it";
import { getReferenceEntry, REFERENCE } from "@/content";
import { Crumbs } from "@/components/crumbs";

export function generateStaticParams() {
  return REFERENCE.flatMap((group) =>
    group.entries.map((entry) => ({ category: group.category, id: entry.id })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}): Promise<Metadata> {
  const { category, id } = await params;
  const found = getReferenceEntry(id);
  if (!found || found.group.category !== category)
    return { title: "Reference entry not found" };
  return {
    title: `${found.entry.name} reference`,
    description: found.entry.summary,
  };
}

export default async function ReferenceEntryPage({
  params,
}: {
  params: Promise<{ category: string; id: string }>;
}) {
  const { category, id } = await params;
  const found = getReferenceEntry(id);
  if (!found || found.group.category !== category)
    notFound();

  const { entry, group } = found;
  const position = group.entries.findIndex((item) => item.id === entry.id);
  const prev = group.entries[position - 1];
  const next = group.entries[position + 1];

  return (
    <article className="grid gap-x-16 xl:grid-cols-[13rem_minmax(0,1fr)]">
      <div className="xl:col-span-2">
        <Crumbs
          items={[
            { label: "Reference", href: "/reference" },
            { label: group.label, href: `/reference/${group.category}` },
            { label: entry.name },
          ]}
        />
      </div>

      {/* Every entry of the group, so looking up the next method is one press. */}
      <nav aria-label={`${group.label} entries`} className="max-xl:hidden">
        <ul className="reader-rail">
          {group.entries.map((item) => (
            <li key={item.id}>
              <Link
                href={`/reference/${group.category}/${item.id}`}
                aria-current={item.id === entry.id ? "page" : undefined}
                className="rail-link font-mono"
              >
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 space-y-12">
        <header className="space-y-5 border-b border-border pb-8">
          <h1 id="reference-entry-title" className="font-mono text-headline">
            {entry.name}
          </h1>
          <p className="max-w-2xl text-lede text-muted-foreground">{entry.summary}</p>
          <CodeWindow file="signature" lines={[entry.signature]} label={`${entry.name} signature`} />
        </header>

        <div className="prose-lesson text-base" dangerouslySetInnerHTML={{ __html: entry.description }} />

        {entry.params?.length ? (
          <section aria-labelledby="reference-params" className="space-y-3">
            <SectionHead id="reference-params" title="Parameters" />
            <dl className="border-b border-border-subtle">
              {entry.params.map((param) => (
                <div key={param.name} className="grid gap-x-8 gap-y-1 border-t border-border-subtle py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                  <dt className="font-mono text-base font-semibold text-syn-def">{param.name}</dt>
                  <dd className="prose-lesson text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: param.desc }} />
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        <section aria-labelledby="reference-returns" className="space-y-3">
          <SectionHead id="reference-returns" title="Returns" />
          <div className="prose-lesson text-base leading-relaxed" dangerouslySetInnerHTML={{ __html: entry.returns }} />
        </section>

        <section aria-labelledby="reference-try" className="space-y-4">
          <SectionHead id="reference-try" title="Try it" />
          <CodeCard code={entry.example} caption="Run it and change it" runnable flush />
          {entry.example2 ? <CodeCard code={entry.example2} caption="Another example" runnable flush /> : null}
        </section>

        {entry.notes?.length ? (
          <section aria-labelledby="reference-notes" className="scope space-y-2">
            <h2 id="reference-notes" className="text-xl font-bold tracking-tight">
              Worth knowing
            </h2>
            <ul className="prose-lesson space-y-2 text-base leading-relaxed">
              {entry.notes.map((note) => (
                <li key={note} className="list-none" dangerouslySetInnerHTML={{ __html: note }} />
              ))}
            </ul>
          </section>
        ) : null}

        {entry.related?.length ? (
          <section aria-labelledby="reference-related" className="space-y-2">
            <h2 id="reference-related" className="text-xl font-bold tracking-tight">
              Related entries
            </h2>
            <ul className="flex flex-wrap gap-x-6">
              {entry.related.map((relatedId) => {
                const target = getReferenceEntry(relatedId);
                return target ? (
                  <li key={relatedId}>
                    <Link
                      href={`/reference/${target.group.category}/${relatedId}`}
                      className="tap inline-flex min-h-10 items-center font-mono text-base font-semibold underline decoration-border underline-offset-4 hover:decoration-current"
                    >
                      {target.entry.name}
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
          </section>
        ) : null}

        <nav className="grid border-y border-border sm:grid-cols-2" aria-label="Reference entry navigation">
          {prev ? (
            <Link href={`/reference/${group.category}/${prev.id}`} data-dir="back" className="row-link flex min-h-16 flex-col justify-center py-3 hover:bg-muted">
              <span className="text-sm text-muted-foreground">Previous</span>
              <code className="text-base font-semibold">{prev.name}</code>
            </Link>
          ) : (
            <span className="max-sm:hidden" />
          )}
          {next ? (
            <Link
              href={`/reference/${group.category}/${next.id}`}
              className="row-link flex min-h-16 flex-col justify-center border-border py-3 hover:bg-muted max-sm:border-t sm:border-l sm:text-right"
            >
              <span className="text-sm text-muted-foreground">Next</span>
              <code className="text-base font-semibold">{next.name}</code>
            </Link>
          ) : null}
        </nav>
      </div>
    </article>
  );
}
