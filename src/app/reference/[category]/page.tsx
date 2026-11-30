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
        <ul className="grid gap-x-12 border-b border-border-subtle lg:grid-cols-2">
          {group.entries.map((entry) => (
            <li key={entry.id} className="border-t border-border-subtle first:border-t-0 lg:nth-2:border-t-0">
              <Link
                href={`/reference/${group.category}/${entry.id}`}
                className="row-link block h-full py-3 hover:bg-muted"
                data-testid={`link-reference-${entry.id}`}
              >
                <span className="flex flex-wrap items-baseline gap-x-4">
                  <code className="text-lg font-semibold text-primary-text">{entry.name}</code>
                  <span className="min-w-0 font-mono text-sm wrap-anywhere text-foreground">{entry.signature}</span>
                </span>
                <span className="block text-base leading-normal text-muted-foreground">{entry.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
