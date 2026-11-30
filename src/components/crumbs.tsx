import Link from "@/components/link";
import { headers } from "next/headers";
import { canonicalUrl, serializeJsonLd } from "@/lib/seo";

export async function Crumbs({
  items,
}: {
  items: { label: string; href?: string; testId?: string }[];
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
    <nav aria-label="Breadcrumb" className="crumbs mb-2 flex flex-wrap items-center gap-x-2 text-sm">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-x-2">
          {item.href ? (
            <Link
              href={item.href}
              data-testid={item.testId}
              className="text-link inline-flex min-h-8 items-center text-muted-foreground hover:text-foreground"
            >
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="inline-flex min-h-8 items-center font-medium">
              {item.label}
            </span>
          )}
          {/* After its item, so a wrapped line never starts with the slash. */}
          {index < items.length - 1 ? (
            <span aria-hidden="true" className="text-muted-foreground">
              /
            </span>
          ) : null}
        </span>
      ))}
    </nav>
    </>
  );
}
