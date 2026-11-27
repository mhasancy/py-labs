import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import { Badge, ButtonLink } from "@/components/ui";
import { CodeCard } from "@/components/code";
import { highlightPython } from "@/components/python-code";
import { getReferenceEntry, getReferenceGroup, REFERENCE } from "@/content";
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
  const group = getReferenceGroup(category);
  const found = getReferenceEntry(id);
  if (!group || !found || !group.entries.some((entry) => entry.id === id))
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
  const group = getReferenceGroup(category);
  const found = getReferenceEntry(id);
  if (!group || !found || !group.entries.some((entry) => entry.id === id))
    notFound();

  const { entry } = found;
  const position = group.entries.findIndex((item) => item.id === entry.id);
  const prev = group.entries[position - 1];
  const next = group.entries[position + 1];
  const user = await currentUser();
  const isSaved = user ? await isBookmarked(user.id, "reference", entry.id) : false;

  return (
    <article className="mx-auto max-w-3xl">
      <Crumbs
        items={[
          { label: "Reference", href: "/reference" },
          { label: group.label, href: `/reference/${group.category}` },
          { label: entry.name },
        ]}
      />
      <header>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Badge tone="primary">{group.label}</Badge>
            <h1 className="mt-3 font-mono text-3xl font-semibold text-primary">
              {entry.name}
            </h1>
            <p className="mt-2 text-lg leading-relaxed text-muted-fg">
              {entry.summary}
            </p>
          </div>
          {user ? (
            <SaveButton
              kind="reference"
              targetId={entry.id}
              initialSaved={isSaved}
            />
          ) : null}
        </div>
        <pre className="cm-s-PyLabs mt-5 overflow-x-auto rounded-lg border border-primary/30 bg-accent p-4 font-mono text-sm text-fg">
          <code>{highlightPython(entry.signature)}</code>
        </pre>
      </header>
      <div
        className="prose-lesson mt-6"
        dangerouslySetInnerHTML={{ __html: entry.description }}
      />

      {entry.params?.length ? (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Parameters</h2>
          <div className="mt-3 overflow-x-auto rounded-lg border border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-bg-subtle text-left text-muted-fg">
                <tr>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {entry.params.map((param) => (
                  <tr key={param.name} className="border-t border-border">
                    <td className="whitespace-nowrap px-3 py-3 align-top font-mono text-primary">
                      {param.name}
                    </td>
                    <td
                      className="px-3 py-3 align-top leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: param.desc }}
                    />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="mt-8">
        <h2 className="text-xl font-semibold">Returns</h2>
        <p
          className="prose-lesson mt-2 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: entry.returns }}
        />
      </section>
      <section className="mt-8">
        <h2 className="text-xl font-semibold">Try it</h2>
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
        <section className="mt-8 rounded-xl border border-warn/30 bg-bg-subtle p-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Lightbulb size={17} className="text-warn" /> Worth knowing
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            {entry.notes.map((note) => (
              <li key={note} dangerouslySetInnerHTML={{ __html: note }} />
            ))}
          </ul>
        </section>
      ) : null}

      {entry.related?.length ? (
        <section className="mt-8">
          <h2 className="text-xl font-semibold">Related entries</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {entry.related.map((relatedId) => {
              const target = getReferenceEntry(relatedId);
              return target ? (
                <Link
                  key={relatedId}
                  href={`/reference/${target.group.category}/${relatedId}`}
                >
                  <Badge tone="primary" className="font-mono hover:bg-accent">
                    {target.entry.name}
                  </Badge>
                </Link>
              ) : null;
            })}
          </div>
        </section>
      ) : null}

      <nav
        className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"
        aria-label="Reference entry navigation"
      >
        {prev ? (
          <ButtonLink
            href={`/reference/${group.category}/${prev.id}`}
            variant="ghost"
          >
            <ArrowLeft size={16} /> <code>{prev.name}</code>
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink
            href={`/reference/${group.category}/${next.id}`}
            variant="outline"
          >
            <code>{next.name}</code> <ArrowRight size={16} />
          </ButtonLink>
        ) : null}
      </nav>
    </article>
  );
}
