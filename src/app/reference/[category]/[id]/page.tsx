import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { CodeCard } from "@/components/code";
import { CodeWindow, PageHero, SectionHead } from "@/components/run-it";
import { getReferenceEntry, REFERENCE } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { SaveButton } from "@/components/save-button";
import { currentUser } from "@/lib/session";
import { isBookmarked } from "@/db/queries/learning";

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
  const user = await currentUser();
  const isSaved = user ? await isBookmarked(user.id, "reference", entry.id) : false;

  return (
    <article className="mx-auto max-w-5xl space-y-10">
      <Crumbs
        items={[
          { label: "Reference", href: "/reference" },
          { label: group.label, href: `/reference/${group.category}` },
          { label: entry.name },
        ]}
      />
      <PageHero
        id="reference-entry-title"
        eyebrow={group.label}
        title={<span className="font-mono">{entry.name}</span>}
        lede={entry.summary}
        actions={
          user ? (
            <SaveButton
              kind="reference"
              targetId={entry.id}
              initialSaved={isSaved}
            />
          ) : null
        }
        panel={<CodeWindow file="signature" lines={[entry.signature]} label={`${entry.name} signature`} />}
      />

      <div className="mx-auto max-w-3xl space-y-10">
        <div
          className="prose-lesson"
          dangerouslySetInnerHTML={{ __html: entry.description }}
        />

        {entry.params?.length ? (
          <section aria-labelledby="reference-params" className="space-y-4">
            <SectionHead id="reference-params" eyebrow="Arguments" title="Parameters" size="md" />
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="min-w-full text-sm">
                <thead className="bg-muted text-left text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody>
                  {entry.params.map((param) => (
                    <tr key={param.name} className="border-t border-border-subtle">
                      <td className="whitespace-nowrap px-4 py-3 align-top font-mono text-syn-def">
                        {param.name}
                      </td>
                      <td
                        className="px-4 py-3 align-top leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: param.desc }}
                      />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section aria-labelledby="reference-returns" className="space-y-3">
          <SectionHead id="reference-returns" eyebrow="Result" title="Returns" size="md" />
          <p
            className="prose-lesson leading-relaxed"
            dangerouslySetInnerHTML={{ __html: entry.returns }}
          />
        </section>

        <section aria-labelledby="reference-try" className="space-y-4">
          <SectionHead id="reference-try" eyebrow="Run it" title="Try it" size="md" />
          <CodeCard
            code={entry.example}
            caption="Run it and change it"
            runnable
          />
          {entry.example2 ? (
            <CodeCard code={entry.example2} caption="Another example" runnable />
          ) : null}
        </section>

        {entry.notes?.length ? (
          <section aria-labelledby="reference-notes" className="rounded-xl border border-warning-border bg-warning-subtle p-5">
            <h2 id="reference-notes" className="flex items-center gap-2 text-lg font-semibold">
              <Lightbulb size={17} className="text-warning-text" aria-hidden="true" /> Worth knowing
            </h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed">
              {entry.notes.map((note) => (
                <li key={note} dangerouslySetInnerHTML={{ __html: note }} />
              ))}
            </ul>
          </section>
        ) : null}

        {entry.related?.length ? (
          <section aria-labelledby="reference-related" className="space-y-3">
            <h2 id="reference-related" className="text-lg font-semibold">Related entries</h2>
            <ul className="flex flex-wrap gap-2">
              {entry.related.map((relatedId) => {
                const target = getReferenceEntry(relatedId);
                return target ? (
                  <li key={relatedId}>
                    <Link
                      href={`/reference/${target.group.category}/${relatedId}`}
                      className="press inline-flex rounded-full border border-primary-border bg-primary-subtle px-3 py-1 font-mono text-xs font-medium text-primary-text hover:border-primary"
                    >
                      {target.entry.name}
                    </Link>
                  </li>
                ) : null;
              })}
            </ul>
          </section>
        ) : null}

        <nav
          className="grid gap-3 border-t border-border pt-6 sm:grid-cols-2"
          aria-label="Reference entry navigation"
        >
          {prev ? (
            <ButtonLink
              href={`/reference/${group.category}/${prev.id}`}
              variant="outline"
              className="press justify-start rounded-full"
            >
              <ArrowLeft size={16} aria-hidden="true" /> <code>{prev.name}</code>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink
              href={`/reference/${group.category}/${next.id}`}
              variant="outline"
              className="press justify-end rounded-full sm:col-start-2"
            >
              <code>{next.name}</code> <ArrowRight size={16} aria-hidden="true" />
            </ButtonLink>
          ) : null}
        </nav>
      </div>
    </article>
  );
}
