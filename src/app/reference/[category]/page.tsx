import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/link";
import { PageHero } from "@/components/run-it";
import { getReferenceGroup, REFERENCE } from "@/content";
import { Crumbs } from "@/components/crumbs";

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
  return { title: group.label, description: group.blurb };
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
    <div className="space-y-8">
      <div>
        <Crumbs items={[{ label: "Reference", href: "/reference" }, { label: group.label }]} />
        <PageHero
          id="reference-group-title"
          size="compact"
          title={group.label}
          lede={`${group.blurb} ${group.entries.length} entries.`}
        />
      </div>
      <section aria-label={`${group.label} entries`}>
        <ul className="border-b border-border-subtle">
          {group.entries.map((entry) => (
            <li key={entry.id} className="border-t border-border-subtle first:border-t-0">
              <Link
                href={`/reference/${group.category}/${entry.id}`}
                className="row-link grid gap-x-10 gap-y-1 py-4 hover:bg-muted lg:grid-cols-[12rem_minmax(0,4fr)_minmax(0,5fr)] lg:items-baseline"
                data-testid={`link-reference-${entry.id}`}
              >
                <code className="text-lg font-semibold text-primary-text">{entry.name}</code>
                <span className="block overflow-x-auto font-mono text-sm text-foreground">{entry.signature}</span>
                <span className="block text-base leading-relaxed text-muted-foreground">{entry.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
