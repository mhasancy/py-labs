import { NextResponse } from "next/server";
import {
  canDownloadFile,
  getFile,
} from "@/lib/queries";
import { currentUser } from "@/lib/session";
import { readObject } from "@/lib/storage";

/**
 * Streams a stored file back to its owner or an explicitly granted recipient.
 *
 * Two decisions worth naming:
 *
 * 1. `Content-Disposition: attachment` on everything. An uploaded .svg or .html
 *    served inline would run in the app's own origin, which turns the drive into
 *    a stored-XSS vector against its own users. Forcing a download removes the
 *    entire class of problem, and the `X-Content-Type-Options: nosniff` header
 *    stops a browser from second-guessing the type.
 * 2. A Node stream, converted to a web stream, rather than reading the file into
 *    a Buffer. Ten concurrent 10 MB downloads should not be 100 MB of heap.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user)
    return new NextResponse("Sign in to download files.", { status: 401 });

  const { id } = await params;
  const fileId = Number(id);
  if (!Number.isInteger(fileId))
    return new NextResponse("Not found", { status: 404 });

  const file = await getFile(fileId);
  // Administrator status alone grants no access. An admin must have the group
  // grant, while another learner needs a grant to their exact user id. A 404
  // for every refused id prevents either role from enumerating private files.
  const permitted =
    file &&
    await canDownloadFile(file, { id: user.id, role: user.role });
  if (!file || !permitted)
    return new NextResponse("Not found", { status: 404 });

  let body: ReadableStream<Uint8Array>;
  try {
    const object = await readObject(file.storageKey);
    if (!object) throw new Error("Stored object not found.");
    body = object.body;
  } catch {
    return new NextResponse("That file is no longer on storage.", {
      status: 410,
    });
  }

  // RFC 6266: a plain ASCII fallback plus a UTF-8 form, so non-Latin filenames
  // survive the round trip.
  const ascii = file.name.replace(/[^\x20-\x7e]/g, "_");
  return new NextResponse(body, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-cache, no-store, must-revalidate",
      ETag: `"${file.storageKey}"`,
    },
  });
}
