import Link from "next/link";
import { headers } from "next/headers";
import { ChevronRight } from "lucide-react";
import { canonicalUrl, serializeJsonLd } from "@/lib/seo";

export async function Crumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  // Middleware mints a per-response CSP nonce; without it this script is
  // blocked in production and the rich result silently disappears.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Mirrors the visible trail as BreadcrumbList structured data so every
  // content page using Crumbs (lessons, modules, reference, cheatsheets,
  // practice) carries crawler-readable hierarchy with zero per-page edits.
  // The final crumb is the current page and carries no href.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: canonicalUrl(item.href) } : {}),
    })),
  };
  return (
    <>
    <script
      type="application/ld+json"
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
    />
    <nav
      aria-label="Breadcrumb"
      className="mb-4 flex flex-wrap items-center gap-1 font-mono text-xs"
    >
      {items.map((item, index) => (
        <span
          key={`${item.label}-${index}`}
          className="flex items-center gap-1"
        >
          {index > 0 ? (
            <ChevronRight size={14} className="text-muted-foreground" />
          ) : null}
          {item.href ? (
            <Link
              href={item.href}
              className="inline-flex min-h-6 items-center text-muted-foreground hover:text-foreground hover:underline"
            >
              {item.label}
            </Link>
          ) : (
            <span className="font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
    </>
  );
}
