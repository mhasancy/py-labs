/**
 * Drive folders (migration 0051). Pure and safe in client components.
 *
 * A folder is a relative path with "/" between folder names: '' is the top of
 * the Drive, "data/2022" is the folder 2022 inside data. Every place that takes
 * a folder from a person or a request goes through normalizeFolder.
 */
export const MAX_FOLDER_DEPTH = 6;
export const MAX_FOLDER_NAME = 60;
export const MAX_FOLDER_PATH = 400;
/** Folders one learner may make, empty or not (owner request, 2026-12-19). */
export const MAX_FOLDERS = 200;

/** One folder name as it is kept, or null when nothing usable is left. */
export function cleanFolderName(input: string): string | null {
  const cleaned = input
    .replace(/[\u0000-\u001f\u007f"\\/:*?<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned === "." || cleaned === ".." || cleaned.length > MAX_FOLDER_NAME) return null;
  return cleaned;
}

/** A folder path as it is kept ('' for the top), or null when a part is not a usable name or it is too deep. */
export function normalizeFolder(input: string | null | undefined): string | null {
  if (input == null) return "";
  const parts = input.split(/[\\/]+/).map((part) => part.trim()).filter(Boolean);
  if (parts.length > MAX_FOLDER_DEPTH) return null;
  const cleaned: string[] = [];
  for (const part of parts) {
    const name = cleanFolderName(part);
    if (name === null) return null;
    cleaned.push(name);
  }
  const path = cleaned.join("/");
  return path.length > MAX_FOLDER_PATH ? null : path;
}

export function joinFolder(parent: string, child: string): string {
  return parent ? (child ? `${parent}/${child}` : parent) : child;
}

/** The folder that holds this one ('' for a folder at the top). */
export function parentFolder(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "" : path.slice(0, slash);
}

/** The last name of a folder path. */
export function folderName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** True when `path` is `folder` or inside it. */
export function isWithin(path: string, folder: string): boolean {
  return folder === "" || path === folder || path.startsWith(`${folder}/`);
}

/** Every folder on the way to `path`, top first: "a/b/c" gives a, a/b, a/b/c. */
export function folderAncestry(path: string): string[] {
  if (!path) return [];
  const parts = path.split("/");
  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

/** The folders directly inside `current`, by name, from any list of folder paths (their ancestors count too). */
export function childFolders(paths: Iterable<string>, current: string): string[] {
  const children = new Set<string>();
  for (const path of paths) {
    for (const folder of folderAncestry(path)) {
      if (parentFolder(folder) === current && folder !== current) children.add(folder);
    }
  }
  return [...children].sort((a, b) => folderName(a).localeCompare(folderName(b), undefined, { sensitivity: "base" }));
}

/** `path` as seen from inside `base`: "data/a.txt" from "data" is "a.txt". Call only when isWithin(path, base). */
export function relativeTo(path: string, base: string): string {
  return base ? path.slice(base.length + 1) : path;
}
