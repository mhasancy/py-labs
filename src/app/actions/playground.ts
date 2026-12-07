"use server";

import { z } from "zod";
import { canDownloadFile, findUserFileByName, getFile, listUserCodeFiles } from "@/db/queries/files";
import { currentUser } from "@/lib/session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { MAX_TEXT_READ_BYTES, formatBytes, readObject, readTextBounded, sanitizeName } from "@/lib/storage";
import { recordStorageRead, storageErrorMessage, writeFileWithReservation } from "@/lib/storage-accounting";

export type SavePlaygroundFileResult =
 | { ok: true; fileId: number; version: number; filename: string; message: string }
 | { ok: false; signedIn?: boolean; duplicate?: boolean; existingFileId?: number; existingVersion?: number; filename?: string; suggestedName?: string; message: string };

const saveSchema = z.object({ fileId: z.number().int().positive().nullish(), filename: z.string().max(120), code: z.string().max(MAX_TEXT_READ_BYTES), overwrite: z.boolean().optional(), expectedVersion: z.number().int().positive().optional() });

export async function savePlaygroundFile(input: {
 fileId?: number | null; filename: string; code: string; overwrite?: boolean; expectedVersion?: number;
}): Promise<SavePlaygroundFileResult> {
 const user = await currentUser();
 if (!user) return { ok: false, signedIn: false, message: "Sign in to save files to your PyLabs Drive." };
 if (!await enforceRateLimit("playground", String(user.id))) {
  return { ok: false, message: "Too many playground saves. Please try again later." };
 }
 const parsed = saveSchema.safeParse(input);
 if (!parsed.success) return { ok: false, message: "Invalid file name, size, or version." };
 let name = sanitizeName(parsed.data.filename.trim() || "main.py");
 if (!name.toLowerCase().endsWith(".py")) name += ".py";
 const bytes = new TextEncoder().encode(parsed.data.code);
 if (bytes.byteLength > MAX_TEXT_READ_BYTES) return { ok: false, message: `File exceeds the ${formatBytes(MAX_TEXT_READ_BYTES)} editor limit.` };
 try {
  const existing = await findUserFileByName(user.id, name);
  if (existing && existing.id !== input.fileId && !input.overwrite) {
   return { ok: false, duplicate: true, existingFileId: existing.id, existingVersion: existing.version, filename: name,
    suggestedName: name.replace(/\.py$/i, `-${crypto.randomUUID().slice(0, 8)}.py`), message: "A file with this name exists. Confirm overwrite or save a copy." };
  }
  const targetId = input.fileId ?? (input.overwrite ? existing?.id : undefined);
  if (targetId) {
   const file = await getFile(targetId);
   if (!file || file.userId !== user.id || file.quarantined) return { ok: false, message: "This file is unavailable. Shared files must be saved as a copy." };
  }
  const saved = await writeFileWithReservation({ userId:user.id,name,mimeType:"text/x-python",kind:"code",size:bytes.byteLength,body:bytes,fileId:targetId ?? undefined,expectedVersion:input.expectedVersion });
  // This editor owns its saved file/version state. Any revalidatePath from a
  // Server Action makes this Next version render the active page again, even
  // when the requested path is /files. Avoid an autosave-triggered page refresh
  // while Python is running. Drive reads uncached owner data on navigation,
  // and the editor's Open from Drive action fetches its list on every opening.
  return { ok:true,fileId:saved.id,version:saved.version,filename:name,message:`Saved ${name} to Drive.` };
 } catch (error) { return { ok:false,message:storageErrorMessage(error) }; }
}

export async function loadPlaygroundFile(fileId: number): Promise<
 | { ok:true;fileId:number;version:number;filename:string;code:string;readOnly:boolean }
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
  return {ok:true,fileId:file.id,version:file.version,filename:file.name,code:await readTextBounded(object.body),readOnly:file.userId!==user.id};
 } catch { return {ok:false,message:"File content is temporarily unavailable."}; }
}

export async function listPlaygroundFiles(): Promise<{id:number;name:string;size:number;createdAt:number}[]> {
 const user=await currentUser(); if (!user) return [];
 if (!await enforceRateLimit("playground", String(user.id))) return [];
 return (await listUserCodeFiles(user.id)).filter(file=>!file.quarantined && file.name.toLowerCase().endsWith(".py")).map(file=>({id:file.id,name:file.name,size:file.size,createdAt:file.createdAt}));
}
