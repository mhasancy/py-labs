import { headers } from "next/headers";
import { serializeJsonLd } from "@/lib/seo";

/**
 * Structured data for one page, as an inline script carrying the CSP nonce.
 * Its own server component, like Crumbs, so the page that renders it does not
 * read request headers itself.
 */
export async function JsonLd({ data }: { data: unknown }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
