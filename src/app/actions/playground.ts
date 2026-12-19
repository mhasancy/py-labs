"use server";

import { z } from "zod";
import { canDownloadFile, findUserFileByName, getFile, listFolderTreeFiles, listUserCodeFiles } from "@/db/queries/files";
import { normalizeFolder, relativeTo } from "@/lib/drive-folders";
import { WORKSPACE_LOAD } from "@/lib/playground-workspace";
import { MAX_WORKSPACE_BYTES, MAX_WORKSPACE_FILES } from "../../../runner/src/protocol";
import { currentUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { MAX_TEXT_READ_BYTES, formatBytes, readObject, readTextBounded, sanitizeName } from "@/lib/storage";
import { recordStorageRead, storageErrorMessage, writeFileWithReservation } from "@/lib/storage-accounting";

export type SavePlaygroundFileResult =
 | { ok: true; fileId: number; version: number; filename: string; message: string }
 | { ok: false; signedIn?: boolean; duplicate?: boolean; existingFileId?: number; existingVersion?: number; filename?: string; suggestedName?: string; message: string };

const saveSchema = z.object({ fileId: z.number().int().positive().nullish(), filename: z.string().max(120), code: z.string().max(MAX_TEXT_READ_BYTES), overwrite: z.boolean().optional(), expectedVersion: z.number().int().positive().optional(), folder: z.string().max(400).optional() });

export async function savePlaygroundFile(input: {
 fileId?: number | null; filename: string; code: string; overwrite?: boolean; expectedVersion?: number;
 /** Drive folder of a new file ('' or absent: the top). A file that exists stays where it is. */
 folder?: string;
}): Promise<SavePlaygroundFileResult> {
 const user = await currentUser();
 if (!user) return { ok: false, signedIn: false, message: "Sign in to save files to your PyLabs Drive." };
 if (!await enforceRateLimit("playground", String(user.id))) {
  return { ok: false, message: "Too many playground saves. Please try again later." };
 }
 const parsed = saveSchema.safeParse(input);
 if (!parsed.success) return { ok: false, message: "Invalid file name, size, or version." };
 const folder = normalizeFolder(parsed.data.folder ?? "");
 if (folder === null) return { ok: false, message: "That folder name cannot be used." };
 let name = sanitizeName(parsed.data.filename.trim() || "main.py");
 if (!name.toLowerCase().endsWith(".py")) name += ".py";
 const bytes = new TextEncoder().encode(parsed.data.code);
 if (bytes.byteLength > MAX_TEXT_READ_BYTES) return { ok: false, message: `File exceeds the ${formatBytes(MAX_TEXT_READ_BYTES)} editor limit.` };
 try {
  const existing = await findUserFileByName(user.id, name, folder);
  if (existing && existing.id !== input.fileId && !input.overwrite) {
   return { ok: false, duplicate: true, existingFileId: existing.id, existingVersion: existing.version, filename: name,
    suggestedName: name.replace(/\.py$/i, `-${crypto.randomUUID().slice(0, 8)}.py`), message: "A file with this name exists. Confirm overwrite or save a copy." };
  }
  const targetId = input.fileId ?? (input.overwrite ? existing?.id : undefined);
  if (targetId) {
   const file = await getFile(targetId);
   if (!file || file.userId !== user.id || file.quarantined) return { ok: false, message: "This file is unavailable. Shared files must be saved as a copy." };
  }
  const saved = await writeFileWithReservation({ userId:user.id,name,mimeType:"text/x-python",kind:"code",size:bytes.byteLength,body:bytes,fileId:targetId ?? undefined,expectedVersion:input.expectedVersion,folder });
  // This editor owns its saved file/version state. Any revalidatePath from a
  // Server Action makes this Next version render the active page again, even
  // when the requested path is /files. Avoid a save-triggered page refresh
  // while Python is running. Drive reads uncached owner data on navigation,
  // and the editor's Open from Drive action fetches its list on every opening.
  return { ok:true,fileId:saved.id,version:saved.version,filename:name,message:`Saved ${name} to Drive.` };
 } catch (error) { return { ok:false,message:storageErrorMessage(error) }; }
}

export async function loadPlaygroundFile(fileId: number): Promise<
 | { ok:true;fileId:number;version:number;filename:string;code:string;readOnly:boolean;folder:string }
 | { ok:false;message:string }
> {
 const user=await currentUser();
 if (!user) return {ok:false,message:"Sign in to load files."};
 if (!await enforceRateLimit("playground", String(user.id))) {
  return {ok:false,message:"Too many playground loads. Please try again later."};
 }
 if (!Number.isSafeInteger(fileId) || fileId<1) return {ok:false,message:"File not found or access denied."};
 try {
  const file=await getFile(fileId);
  if (!file || file.quarantined || !file.name.toLowerCase().endsWith(".py") || !(await canDownloadFile(file,user))) return {ok:false,message:"File not found or access denied."};
  if (file.size > MAX_TEXT_READ_BYTES) return {ok:false,message:`This file is larger than the ${formatBytes(MAX_TEXT_READ_BYTES)} editor limit. Download it from Drive instead.`};
  await recordStorageRead();
  const object=await readObject(file.storageKey);
  if (!object) return {ok:false,message:"File content is not available."};
  return {ok:true,fileId:file.id,version:file.version,filename:file.name,code:await readTextBounded(object.body),readOnly:file.userId!==user.id,folder:file.userId===user.id?file.folder:""};
 } catch { return {ok:false,message:"File content is temporarily unavailable."}; }
}

export async function listPlaygroundFiles(): Promise<{id:number;name:string;size:number;createdAt:number;folder:string}[]> {
 const user=await currentUser(); if (!user) return [];
 if (!await enforceRateLimit("playground", String(user.id))) return [];
 return (await listUserCodeFiles(user.id)).filter(file=>!file.quarantined && file.name.toLowerCase().endsWith(".py")).map(file=>({id:file.id,name:file.name,size:file.size,createdAt:file.createdAt,folder:file.folder}));
}

/** The Files panel copies at most this much of a Drive folder into the Playground, in one request. */
const WORKSPACE_LOAD_BYTES = WORKSPACE_LOAD.totalMb * 1024 * 1024;
const WORKSPACE_LOAD_FILES = WORKSPACE_LOAD.files;
const WORKSPACE_FILE_BYTES = WORKSPACE_LOAD.fileKb * 1024;

export type WorkspaceLoad = {
 folder: string;
 /** Paths relative to `folder`. UTF-8 text arrives as text, any other bytes as base64. */
 files: { id: number; path: string; version: number; size: number; text?: string; base64?: string }[];
 /** Files left out: bigger than 512 KB, or past 1 MB or 40 files in all. */
 skipped: number;
};

async function readBytes(body: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array | null> {
 const reader = body.getReader();
 const parts: Uint8Array[] = [];
 let size = 0;
 try {
  while (true) {
   const { done, value } = await reader.read();
   if (done) break;
   size += value.byteLength;
   if (size > limit) { await reader.cancel().catch(() => undefined); return null; }
   parts.push(value);
  }
 } finally { reader.releaseLock(); }
 const bytes = new Uint8Array(size);
 let at = 0;
 for (const part of parts) { bytes.set(part, at); at += part.byteLength; }
 return bytes;
}

function toBase64(bytes: Uint8Array): string {
 let binary = "";
 for (let at = 0; at < bytes.byteLength; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
 return btoa(binary);
}

/**
 * The learner's own Drive files in one folder and the folders inside it, as
 * the Playground's working folder (owner request, 2026-12-19), so Python's
 * open() finds them. One request a visit: one rate-limit count, one indexed
 * read, one storage-read count for the batch, then the small objects.
 */
export async function loadWorkspaceFiles(rawFolder: string): Promise<WorkspaceLoad | { error: string }> {
 const user = await currentUser();
 if (!user) return { error: "Sign in to use your Drive files." };
 if (!await enforceRateLimit("playground", String(user.id))) return { error: "Too many Playground requests. Try again later." };
 const folder = typeof rawFolder === "string" ? normalizeFolder(rawFolder) : null;
 if (folder === null) return { error: "That folder is not available." };
 const rows = await listFolderTreeFiles(user.id, folder, 200);
 const chosen: typeof rows = [];
 let total = 0;
 for (const row of rows) {
  if (row.size > WORKSPACE_FILE_BYTES || chosen.length >= Math.min(WORKSPACE_LOAD_FILES, MAX_WORKSPACE_FILES) || total + row.size > Math.min(WORKSPACE_LOAD_BYTES, MAX_WORKSPACE_BYTES)) continue;
  total += row.size;
  chosen.push(row);
 }
 const files: WorkspaceLoad["files"] = [];
 try {
  if (chosen.length) await recordStorageRead(chosen.length);
  for (const row of chosen) {
   const object = await readObject(row.storageKey);
   if (!object) continue;
   const bytes = await readBytes(object.body, WORKSPACE_FILE_BYTES);
   if (!bytes) continue;
   const path = [relativeTo(row.folder, folder), row.name].filter(Boolean).join("/");
   let text: string | undefined;
   try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = undefined; }
   files.push({ id: row.id, path, version: row.version, size: bytes.byteLength, ...(text !== undefined ? { text } : { base64: toBase64(bytes) }) });
  }
 } catch {
  return { error: "Your Drive files are not available right now. Try again later." };
 }
 return { folder, files, skipped: rows.length - files.length };
}
