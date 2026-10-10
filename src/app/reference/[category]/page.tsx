import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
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
    <div className="mx-auto max-w-4xl space-y-6">
      <Crumbs
        items={[
          { label: "Reference", href: "/reference" },
          { label: group.label },
        ]}
      />
      <PageHeader
        eyebrow="Reference group"
        title={group.label}
        lead={`${group.blurb} ${group.entries.length} entries.`}
      />
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {group.entries.map((entry) => (
            <li key={entry.id}>
              <Link
                href={`/reference/${group.category}/${entry.id}`}
                className="flex gap-3 px-4 py-4 transition-colors hover:bg-accent"
                data-testid={`link-reference-${entry.id}`}
              >
                <span className="min-w-0 flex-1">
                  <code className="font-semibold text-primary-text">
                    {entry.name}
                  </code>
                  <span className="mt-1 block overflow-x-auto font-mono text-xs text-muted-foreground">
                    {entry.signature}
                  </span>
                  <span className="mt-1.5 block text-sm leading-relaxed text-muted-foreground">
                    {entry.summary}
                  </span>
                </span>
                <ArrowRight size={17} className="mt-1 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Looking for something else?</p>
        <Link
          href="/reference"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary-text hover:underline"
        >
          All reference groups <ArrowRight size={15} />
        </Link>
      </Card>
    </div>
  );
}
