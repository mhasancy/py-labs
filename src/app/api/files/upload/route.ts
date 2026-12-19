import { withApiContext } from "@/lib/api-context";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/session";
import { admitAndSaveFile } from "@/lib/storage-accounting";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeFolder } from "@/lib/drive-folders";
import { getFile } from "@/db/queries/files";
import { describeExtension, sanitizeName } from "@/lib/storage";

const handlePOST = async function POST(request: Request) {
  const response = (
    body: { ok: boolean; message: string; stop?: boolean },
    status: number,
  ) =>
    NextResponse.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  // Cookie-authenticated uploads require an exact Origin; never trust forwarded host headers.
  const expectedOrigin = new URL(
    process.env.NEXT_PUBLIC_APP_URL || request.url,
  ).origin;
  if (request.headers.get("origin") !== expectedOrigin)
    return response({ ok: false, message: "Upload origin is not permitted." }, 403);
  const user = await currentUser();
  if (!user) return response({ ok: false, message: "Sign in to upload files." }, 401);
  if (!(await enforceRateLimit("files", String(user.id))))
    return response({ ok: false, message: "Too many uploads. Please try again later." }, 429);
  const rawLength = request.headers.get("content-length") ?? "";
  if (!/^\d+$/.test(rawLength))
    return response({ ok: false, message: "Upload requires an explicit content length." }, 411);
  const size = Number(rawLength);
  if (!request.body)
    return response({ ok: false, message: "Upload body is required." }, 400);

  let rawName: string;
  try {
    rawName = decodeURIComponent(request.headers.get("x-file-name") ?? "");
  } catch {
    return response({ ok: false, message: "Invalid filename." }, 400);
  }

  // The Drive folder of a new file (X-File-Folder) and, to replace a file the
  // learner owns, its id and current version (X-File-Id, X-File-Version). The
  // completion trigger checks the owner and the version; nothing else is trusted.
  let folder: string | null;
  try {
    folder = normalizeFolder(decodeURIComponent(request.headers.get("x-file-folder") ?? ""));
  } catch {
    folder = null;
  }
  if (folder === null) return response({ ok: false, message: "That folder name cannot be used." }, 400);
  const rawId = request.headers.get("x-file-id");
  const rawVersion = request.headers.get("x-file-version");
  if ((rawId === null) !== (rawVersion === null) || (rawId !== null && !/^[1-9]\d{0,15}$/.test(rawId)) || (rawVersion !== null && !/^[1-9]\d{0,15}$/.test(rawVersion)))
    return response({ ok: false, message: "Reload the file before replacing it." }, 400);
  const replace: { fileId?: number; expectedVersion?: number } = rawId !== null && rawVersion !== null ? { fileId: Number(rawId), expectedVersion: Number(rawVersion) } : {};
  if (replace.fileId !== undefined) {
    // A replacement keeps the file's type: the same served type, so the name cannot swap a text file for another kind.
    const existing = await getFile(replace.fileId);
    if (!existing || existing.userId !== user.id || existing.quarantined || describeExtension(sanitizeName(rawName))?.mime !== existing.mimeType)
      return response({ ok: false, message: "That file cannot be replaced. Save a copy instead." }, 409);
  }

  const admission = await admitAndSaveFile({
    userId: user.id,
    rawName,
    size,
    body: request.body,
    folder,
    ...replace,
  });

  if (!admission.ok) {
    return response({ ok: false, message: admission.message, ...(admission.stop && { stop: true }) }, admission.status);
  }

  return NextResponse.json(
    { ok: true, message: `${admission.name} uploaded.`, fileId: admission.file.id, version: admission.file.version },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
};

export const POST = withApiContext("/api/files/upload", handlePOST);
