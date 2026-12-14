import Link from "@/components/link";
import { listGallery } from "@/db/queries/files";
import { GALLERY_SHOWN, publicLinkPath } from "@/lib/public-links";

/**
 * Programs learners asked to show and the administrator approved (plan T12):
 * titles only, never names, each opening its read-only public page. Streams
 * after the editor so it never delays it; nothing shows while it is empty.
 *
 * Optional decoration, so a failed read renders nothing (plan V0): a thrown
 * read here once reached the deploy-time guest copy of /playground and broke
 * the whole page for every guest (React error 441, 2026-12-14).
 */
export async function MadeByLearners() {
  const items = await listGallery(GALLERY_SHOWN).catch(() => null);
  if (!items?.length) return null;
  return (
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
  );
}
