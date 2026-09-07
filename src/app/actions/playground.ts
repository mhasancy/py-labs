"use server";

import { revalidatePath } from "next/cache";
import {
  canDownloadFile,
  findUserFileByName,
  getFile,
  globalStorageStatus,
  insertFile,
  listUserCodeFiles,
  recordStorageOperation,
  storageUsed,
  updateFileContent,
} from "@/lib/queries";
import { currentUser } from "@/lib/session";
import {
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  deleteObject,
  putObject,
  readObject,
  sanitizeName,
} from "@/lib/storage";

export type SavePlaygroundFileResult =
  | {
      ok: true;
      fileId: number;
      filename: string;
      message: string;
    }
  | {
      ok: false;
      signedIn?: boolean;
      duplicate?: boolean;
      existingFileId?: number;
      filename?: string;
      suggestedName?: string;
      message: string;
    };

export async function savePlaygroundFile(input: {
  fileId?: number | null;
  filename: string;
  code: string;
  overwrite?: boolean;
}): Promise<SavePlaygroundFileResult> {
  const user = await currentUser();
  if (!user) {
    return {
      ok: false,
      signedIn: false,
      message: "Sign in to save files to your PyLabs Drive.",
    };
  }

  const rawName = input.filename?.trim() || "main.py";
  let cleanName = sanitizeName(rawName);
  if (!cleanName.toLowerCase().endsWith(".py")) {
    cleanName = `${cleanName}.py`;
  }

  const bytes = Buffer.from(input.code ?? "", "utf8");
  if (bytes.byteLength > MAX_FILE_BYTES) {
    return {
      ok: false,
      message: "File exceeds 10MB limit.",
    };
  }

  // Global safety ceiling check: 9.8 GB Lifetime Cap
  const globalStatus = await globalStorageStatus(bytes.byteLength);
  if (globalStatus.wouldExceed || globalStatus.isExceeded) {
    return {
      ok: false,
      message:
        globalStatus.pauseReason ??
        `Data Volume Lifetime Limit (${globalStatus.maxLabel}) has been reached. All uploads from users and admins are blocked to protect storage capacity.`,
    };
  }

  // Check quota
  const used = await storageUsed(user.id);
  let existingOldSize = 0;
  if (input.fileId) {
    const cur = await getFile(input.fileId);
    if (cur && cur.userId === user.id) {
      existingOldSize = cur.size;
    }
  }
  if (used - existingOldSize + bytes.byteLength > MAX_TOTAL_BYTES) {
    return {
      ok: false,
      message: "Your PyLabs Drive storage quota is full.",
    };
  }

  // Check duplicate filename
  const existingNamed = await findUserFileByName(user.id, cleanName);
  if (existingNamed) {
    const isSameFile = input.fileId && input.fileId === existingNamed.id;
    if (!isSameFile && !input.overwrite) {
      // Generate suggested unique name
      const baseWithoutExt = cleanName.replace(/\.py$/i, "");
      let counter = 1;
      let suggested = `${baseWithoutExt} (${counter}).py`;
      while (await findUserFileByName(user.id, suggested)) {
        counter++;
        suggested = `${baseWithoutExt} (${counter}).py`;
      }

      return {
        ok: false,
        duplicate: true,
        existingFileId: existingNamed.id,
        filename: cleanName,
        suggestedName: suggested,
        message: `A file named "${cleanName}" already exists in your drive.`,
      };
    }
  }

  // If updating existing file: either by fileId or by confirmed overwrite of existingNamed
  const targetFileId = input.fileId ?? (input.overwrite ? existingNamed?.id : null);
  if (targetFileId) {
    const targetFile = await getFile(targetFileId);
    if (targetFile && targetFile.userId === user.id) {
      const newStorageKey = await putObject(bytes, "text/x-python");
      await updateFileContent(
        targetFile.id,
        user.id,
        newStorageKey,
        bytes.byteLength,
        cleanName,
      );
      await recordStorageOperation({
        userId: user.id,
        operation: "overwrite",
        bytes: bytes.byteLength,
        fileId: targetFile.id,
        storageKey: newStorageKey,
      });
      if (targetFile.storageKey !== newStorageKey) {
        await deleteObject(targetFile.storageKey).catch(() => {});
      }
      revalidatePath("/files");
      revalidatePath("/playground");
      return {
        ok: true,
        fileId: targetFile.id,
        filename: cleanName,
        message: `Saved ${cleanName} to Drive.`,
      };
    }
  }

  // Otherwise, insert as brand new file
  const storageKey = await putObject(bytes, "text/x-python");
  const created = await insertFile({
    userId: user.id,
    name: cleanName,
    mimeType: "text/x-python",
    size: bytes.byteLength,
    storageKey,
    kind: "code",
  });
  await recordStorageOperation({
    userId: user.id,
    operation: "upload",
    bytes: bytes.byteLength,
    fileId: created.id,
    storageKey,
  });

  revalidatePath("/files");
  revalidatePath("/playground");
  return {
    ok: true,
    fileId: created.id,
    filename: cleanName,
    message: `Saved ${cleanName} to Drive.`,
  };
}

export async function loadPlaygroundFile(fileId: number): Promise<
  | { ok: true; fileId: number; filename: string; code: string }
  | { ok: false; message: string }
> {
  const user = await currentUser();
  if (!user) {
    return { ok: false, message: "Sign in to load files." };
  }

  const file = await getFile(fileId);
  const permitted =
    file &&
    (file.userId === user.id ||
      (await canDownloadFile(file, { id: user.id, role: user.role })));
  if (!file || !permitted) {
    return { ok: false, message: "File not found or access denied." };
  }

  const obj = await readObject(file.storageKey);
  if (!obj) {
    return { ok: false, message: "File content is not available." };
  }

  const reader = obj.body.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }

  const text = Buffer.concat(chunks).toString("utf8");
  return {
    ok: true,
    fileId: file.id,
    filename: file.name,
    code: text,
  };
}

export async function listPlaygroundFiles(): Promise<
  { id: number; name: string; size: number; createdAt: number }[]
> {
  const user = await currentUser();
  if (!user) return [];

  const list = await listUserCodeFiles(user.id);
  return list.map((f) => ({
    id: f.id,
    name: f.name,
    size: f.size,
    createdAt: f.createdAt,
  }));
}
