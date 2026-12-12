import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/link";
import { CodeCard } from "@/components/code";
import { CodeWindow, PageHero, SectionHead } from "@/components/run-it";
import { getReferenceEntry, REFERENCE } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { pathForLesson } from "@/lib/routes";
import { referenceSeoTitle, seoDescription } from "@/lib/lesson-seo";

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
    title: referenceSeoTitle(found.entry, found.group.category),
    description: seoDescription(`${found.entry.summary} Syntax, parameters, return value and examples with output.`),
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
    <article className="frame-xl max-xl:gap-y-block">
      <div className="xl:col-span-12">
        <PageHero
          id="reference-entry-title"
          ledeSize="lede"
          crumbs={
            <Crumbs
              items={[
                { label: "Reference", href: "/reference" },
                { label: group.label, href: `/reference/${group.category}` },
                { label: entry.name },
              ]}
            />
          }
          title={<span className="font-mono">{entry.name}</span>}
          lede={entry.summary}
        />
      </div>

      {/* Every entry of the group, so looking up the next method is one press. */}
      <nav aria-label={`${group.label} entries`} className="max-xl:hidden xl:col-span-3">
        <ul className="reader-rail rail-out">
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

      <div className="min-w-0 space-y-group xl:col-span-9">
        <CodeWindow file="signature" lines={[entry.signature]} label={`${entry.name} signature`} />

        <div className="prose-lesson text-base" dangerouslySetInnerHTML={{ __html: entry.description }} />

        {entry.params?.length ? (
          <section aria-labelledby="reference-params" className="space-y-3">
            <SectionHead id="reference-params" title="Parameters" />
            <dl className="border-b border-border-subtle">
              {entry.params.map((param) => (
                <div key={param.name} className="grid gap-x-column gap-y-1 border-t border-border-subtle py-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                  <dt className="font-mono text-base font-semibold text-syn-fg">{param.name}</dt>
                  <dd className="prose-lesson text-base" dangerouslySetInnerHTML={{ __html: param.desc }} />
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        <section aria-labelledby="reference-returns" className="space-y-3">
          <SectionHead id="reference-returns" title="Returns" />
          <div className="prose-lesson text-base" dangerouslySetInnerHTML={{ __html: entry.returns }} />
        </section>

        <section aria-labelledby="reference-try" className="space-y-4">
          <SectionHead id="reference-try" title="Try it" />
          <CodeCard code={entry.example} caption="Run it and change it" runnable flush />
          {entry.example2 ? <CodeCard code={entry.example2} caption="Another example" runnable flush /> : null}
        </section>

        {entry.notes?.length ? (
          <section aria-labelledby="reference-notes" className="space-y-4">
            <h2 id="reference-notes" className="text-title">
              Worth knowing
            </h2>
            <ul className="prose-lesson space-y-2 text-base">
              {entry.notes.map((note) => (
                <li key={note} className="list-none" dangerouslySetInnerHTML={{ __html: note }} />
              ))}
            </ul>
          </section>
        ) : null}

        {/* Built by the content pipeline from the code each lesson shows (WI-26). */}
        {entry.usedIn?.length ? (
          <section aria-labelledby="reference-used-in" className="space-y-4" data-testid="reference-used-in">
            <h2 id="reference-used-in" className="text-title">
              Used in these lessons
            </h2>
            <ul className="space-y-2 text-base">
              {entry.usedIn.map((lesson) => (
                <li key={lesson.lessonId}>
                  <Link href={pathForLesson(lesson.lessonId)} className="text-link font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-current">
                    {lesson.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {entry.related?.length ? (
          <section aria-labelledby="reference-related" className="space-y-4">
            <h2 id="reference-related" className="text-title">
              Related entries
            </h2>
            <ul className="flex flex-wrap gap-x-block">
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
