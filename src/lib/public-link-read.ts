import "server-only";
import { getPublicCodeLink, type PublicCodeLink } from "@/db/queries/files";
import { enforceRateLimit } from "@/lib/rate-limit";
import { PUBLIC_LINK_MAX_BYTES, isPublicLinkId, isPublishableName } from "@/lib/public-links";
import { readObject, readTextBounded } from "@/lib/storage";
import { recordStorageRead } from "@/lib/storage-accounting";

export type PublicCodeRead =
  | { status: "ok"; link: PublicCodeLink; code: string }
  | { status: "missing" }
  | { status: "limited" };

/**
 * Reads the code behind a public link (WI-19 step 2) for the /p page and the
 * Playground's "Open a copy". Answers "missing" for any id this app did not
 * issue, a turned-off link, a quarantined or deactivated owner's file, and a
 * file that is no longer Python or has grown past the size limit, so none of
 * those can be told apart. The id shape is checked before any database read,
 * and every open is charged to the per-IP public link budget. Nothing here
 * runs the code.
 */
export async function readPublicCode(rawId: unknown): Promise<PublicCodeRead> {
  if (!isPublicLinkId(rawId)) return { status: "missing" };
  if (!await enforceRateLimit("publiclinks")) return { status: "limited" };
  const link = await getPublicCodeLink(rawId);
  if (!link || !isPublishableName(link.fileName) || link.fileSize > PUBLIC_LINK_MAX_BYTES) return { status: "missing" };
  try {
    await recordStorageRead();
    const object = await readObject(link.storageKey);
    if (!object) return { status: "missing" };
    return { status: "ok", link, code: await readTextBounded(object.body, PUBLIC_LINK_MAX_BYTES) };
  } catch {
    return { status: "missing" };
  }
}
