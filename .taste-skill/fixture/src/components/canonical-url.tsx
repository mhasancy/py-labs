"use client";

/**
 * Keeps a `<link rel="canonical">` in sync with client navigation.
 *
 * Per-page `generateMetadata` cannot know the current path in the shared root
 * layout, so this null-rendering island maintains the single crawler address
 * (origin + clean path, no querystring) as the learner moves around.
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { canonicalUrl } from "@/lib/seo";

export function CanonicalUrl() {
  const pathname = usePathname();
  useEffect(() => {
    const href = canonicalUrl(pathname ?? "/");
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = href;
  }, [pathname]);
  return null;
}
