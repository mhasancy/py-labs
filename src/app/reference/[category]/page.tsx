import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { getReferenceGroup, REFERENCE } from "@/content";
import { Crumbs } from "@/components/crumbs";
import { seoDescription } from "@/lib/lesson-seo";

export function generateStaticParams() {
  return REFERENCE.map((group) => ({ category: group.category }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const group = getReferenceGroup(category);
  if (!group) return { title: "Reference group not found" };
  return {
    title: `Python ${group.label.toLowerCase()}: full list with examples`,
    description: seoDescription(`${group.blurb} Every entry has its syntax, parameters and an example with output.`),
  };
}

export default async function ReferenceGroupPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const group = getReferenceGroup(category);
  if (!group) notFound();

  return (
    <div className="page-stack">
      <PageHero
        crumbs={<Crumbs items={[{ label: "Reference", href: "/reference" }, { label: group.label }]} />}
        id="reference-group-title"
        title={group.label}
        lede={`${group.blurb} ${group.entries.length} entries.`}
      />
      <section aria-label={`${group.label} entries`}>
        {/* One entry a row, name, signature and summary in columns, as on staging (owner, 2026-12-01). */}
        <ul className="border-b border-border-subtle">
          {group.entries.map((entry) => (
            <li key={entry.id} className="border-t border-border-subtle first:border-t-0">
              <Link
                href={`/reference/${group.category}/${entry.id}`}
                className="row-link grid gap-x-column gap-y-1 py-4 hover:bg-muted lg:grid-cols-[12rem_minmax(0,4fr)_minmax(0,5fr)] lg:items-baseline"
                data-testid={`link-reference-${entry.id}`}
              >
                {/* A long name wraps inside its column, after an underscore where it can. */}
                <code className="min-w-0 text-item wrap-anywhere text-primary-text">
                  {entry.name.split("_").map((part, index) => (
                    <Fragment key={index}>
                      {index > 0 ? (
                        <>
                          _<wbr />
                        </>
                      ) : null}
                      {part}
                    </Fragment>
                  ))}
                </code>
                <span className="block min-w-0 font-mono text-sm wrap-anywhere text-foreground">{entry.signature}</span>
                <span className="block text-base text-muted-foreground">{entry.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
