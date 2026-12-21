import { withApiContext } from "@/lib/api-context";
import { createLogger } from "@/lib/logging";
import { listGallery } from "@/db/queries/files";
import { GALLERY_SHOWN } from "@/lib/public-links";

/**
 * The Playground's "Made by learners" list (plan T12) as data: link ids and
 * titles only, never names or file details. Signed-out visitors get the
 * Playground from the copies built at deploy, which hold no database data, so
 * the list loads in the browser from here (src/app/playground/made-by-learners.tsx;
 * CPU limit work, 2026-12-21). The Worker keeps a signed-out answer for a few
 * minutes (src/lib/edge-json-cache.ts) so most loads never start Next.
 */
const handleGET = async function GET(): Promise<Response> {
  try {
    const items = (await listGallery(GALLERY_SHOWN)).map(({ id, title }) => ({ id, title }));
    return Response.json({ items }, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
  } catch {
    createLogger().error("gallery.list_failed", { component: "gallery" });
    return Response.json({ error: "Gallery temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
};

// No request id or D1 bookmark: the answer is the same for everyone and may be kept by the Worker.
export const GET = withApiContext("/api/gallery", handleGET, { publicCache: true });
