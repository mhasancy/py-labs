import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Library } from "lucide-react";
import { ButtonLink } from "@/components/ui";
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
    <div className="mx-auto max-w-5xl space-y-8">
      <Crumbs
        items={[
          { label: "Reference", href: "/reference" },
          { label: group.label },
        ]}
      />
      <PageHero
        id="reference-group-title"
        eyebrow="Reference group"
        title={group.label}
        lede={`${group.blurb} ${group.entries.length} entries.`}
        actions={
          <ButtonLink href="/reference" variant="outline" className="press rounded-full">
            <Library size={15} aria-hidden="true" /> All reference groups
          </ButtonLink>
        }
      />
      <section aria-label={`${group.label} entries`} className="overflow-hidden rounded-xl border border-border bg-popover shadow-card">
        <p className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2.5 text-xs">
          <span className="font-mono text-muted-foreground">{group.category}</span>
          <span className="font-mono tabular-nums text-muted-foreground">{group.entries.length} entries</span>
        </p>
        <ul className="divide-y divide-border-subtle">
          {group.entries.map((entry) => (
            <li key={entry.id}>
              <Link
                href={`/reference/${group.category}/${entry.id}`}
                className="group flex gap-3 px-4 py-4 transition-colors duration-(--motion-quick) ease-crisp hover:bg-primary-subtle"
                data-testid={`link-reference-${entry.id}`}
              >
                <span className="min-w-0 flex-1">
                  <code className="font-semibold text-syn-def">
                    {entry.name}
                  </code>
                  <span className="mt-1 block overflow-x-auto font-mono text-xs text-muted-foreground">
                    {entry.signature}
                  </span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-muted-foreground">
                    {entry.summary}
                  </span>
                </span>
                <ArrowRight
                  size={17}
                  className="mt-1 shrink-0 text-muted-foreground transition-transform duration-(--motion-quick) ease-crisp group-hover:translate-x-0.5 group-hover:text-primary-text"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
