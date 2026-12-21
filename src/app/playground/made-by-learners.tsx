"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/link";
import { GALLERY_SHOWN, isPublicLinkId, publicLinkPath } from "@/lib/public-links";

type GalleryItem = { id: string; title: string };

/** Well-formed entries only, at most the shown count: the list is learner text from the network. */
export function galleryItems(data: unknown): GalleryItem[] {
  const items = (data as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is GalleryItem => isPublicLinkId((item as GalleryItem)?.id) && typeof (item as GalleryItem).title === "string" && (item as GalleryItem).title.trim() !== "")
    .slice(0, GALLERY_SHOWN);
}

/**
 * Programs learners asked to show and the administrator approved (plan T12):
 * titles only, never names, each opening its read-only public page.
 *
 * Loaded in the browser from /api/gallery once the reader scrolls to the end
 * of the page, not rendered on the server: signed-out visitors get the Playground
 * from copies built at deploy, which hold no database data, so a server list
 * never reached them (CPU limit work, 2026-12-21). The Worker keeps the answer
 * for a few minutes (src/lib/edge-json-cache.ts). Nothing shows while the list
 * is empty or its read fails, as before (plan V0).
 */
export function MadeByLearners() {
  const slot = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<GalleryItem[]>([]);
  useEffect(() => {
    const node = slot.current;
    if (!node) return;
    let active = true;
    const load = () => {
      fetch("/api/gallery", { headers: { accept: "application/json" } })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: unknown) => {
          if (active) setItems(galleryItems(data));
        })
        .catch(() => undefined);
    };
    if (typeof IntersectionObserver === "undefined") {
      load();
      return () => {
        active = false;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load();
      },
      // Close to the list only: most visitors stay in the editor, and each request that misses
      // the Worker's copy starts Next (src/lib/edge-json-cache.ts).
      { rootMargin: "200px 0px" },
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);
  return (
    <div ref={slot} data-testid="playground-gallery-slot">
      {items.length ? (
        <section aria-labelledby="playground-gallery" className="mt-section measure space-y-3" data-testid="playground-gallery">
          <h2 id="playground-gallery" className="text-item font-semibold">
            Made by learners
          </h2>
          <p className="text-base text-muted-foreground">
            Programs learners chose to share, checked by an administrator. Open one to read it, then run your own copy.
          </p>
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={publicLinkPath(item.id)} className="row-link" data-testid={`link-gallery-${item.id}`}>
                  <span className="text-base text-foreground">{item.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
