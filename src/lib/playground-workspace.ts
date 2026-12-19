/**
 * The Playground's Files panel: the learner's working folder for one visit
 * (owner request, 2026-12-19). Pure, so it is tested apart from React.
 *
 * Files come from three places: the learner's Drive folder (loaded once a
 * visit), files or a whole folder added from the computer (never sent to the
 * app), and files the program wrote. Every Run copies them into Python's
 * working folder, so `open("data/scores.txt")` works as on a computer. Files a
 * program writes stay here for the visit; Save to Drive keeps one for good.
 */
import { MAX_WORKSPACE_BYTES, MAX_WORKSPACE_FILES, validWorkspacePath, type WorkspaceFile } from "../../runner/src/protocol";

/** What one Drive load brings into the Files panel (loadWorkspaceFiles): the guide shows these numbers. */
export const WORKSPACE_LOAD = { files: 40, fileKb: 512, totalMb: 1 } as const;

export type WorkspaceSource = "drive" | "computer" | "program";

export type WorkspaceEntry = {
  path: string;
  data: Uint8Array;
  source: WorkspaceSource;
  /** The Drive file it matches, when there is one. */
  driveId?: number;
  driveVersion?: number;
  /** Differs from the Drive copy, or has no Drive copy yet (signed-in learners only care). */
  unsaved: boolean;
};

export type Workspace = {
  entries: WorkspaceEntry[];
  /** Folders made in the panel; folders holding files show anyway. */
  folders: string[];
};

export const EMPTY_WORKSPACE: Workspace = { entries: [], folders: [] };

export function workspaceBytes(workspace: Workspace): number {
  return workspace.entries.reduce((sum, entry) => sum + entry.data.byteLength, 0);
}

/** Every folder that shows in the panel: made ones and the ones files sit in, with their parents. */
export function workspaceFolders(workspace: Workspace): string[] {
  const all = new Set<string>();
  const add = (path: string) => {
    const parts = path.split("/");
    for (let depth = 1; depth <= parts.length; depth++) all.add(parts.slice(0, depth).join("/"));
  };
  workspace.folders.forEach(add);
  for (const entry of workspace.entries) {
    const slash = entry.path.lastIndexOf("/");
    if (slash > 0) add(entry.path.slice(0, slash));
  }
  return [...all].sort();
}

/** Why a path cannot join the workspace, or null. A file may not share its path with a folder. */
export function pathProblem(workspace: Workspace, path: string, replacing = false): string | null {
  if (!validWorkspacePath(path)) return "Use plain folder and file names, with no dots-only names.";
  if (workspaceFolders(workspace).includes(path)) return `A folder is already called ${path}.`;
  const parts = path.split("/");
  for (let depth = 1; depth < parts.length; depth++) {
    const folder = parts.slice(0, depth).join("/");
    if (workspace.entries.some((entry) => entry.path === folder)) return `A file is already called ${folder}.`;
  }
  if (!replacing && workspace.entries.some((entry) => entry.path === path)) return `A file is already called ${path}.`;
  return null;
}

export type AddResult = { workspace: Workspace; added: number; skipped: string[] };

/**
 * Adds files (from the computer or a Drive load) within the Run limits. A file
 * with a path already in the workspace replaces it. Files that do not fit are
 * listed in `skipped` with the reason.
 */
export function addFiles(
  workspace: Workspace,
  files: { path: string; data: Uint8Array; source: WorkspaceSource; driveId?: number; driveVersion?: number; unsaved?: boolean }[],
): AddResult {
  let entries = [...workspace.entries];
  const skipped: string[] = [];
  let added = 0;
  for (const file of files) {
    const current: Workspace = { entries, folders: workspace.folders };
    const problem = pathProblem(current, file.path, true);
    if (problem) { skipped.push(`${file.path}: ${problem}`); continue; }
    const others = entries.filter((entry) => entry.path !== file.path);
    const bytes = others.reduce((sum, entry) => sum + entry.data.byteLength, 0) + file.data.byteLength;
    if (others.length + 1 > MAX_WORKSPACE_FILES) { skipped.push(`${file.path}: the Files panel holds ${MAX_WORKSPACE_FILES} files.`); continue; }
    if (bytes > MAX_WORKSPACE_BYTES) { skipped.push(`${file.path}: the Files panel holds ${MAX_WORKSPACE_BYTES / (1024 * 1024)} MB in all.`); continue; }
    const previous = entries.find((entry) => entry.path === file.path);
    entries = [...others, {
      path: file.path,
      data: file.data,
      source: file.source,
      ...(file.driveId !== undefined ? { driveId: file.driveId, driveVersion: file.driveVersion } : previous?.driveId !== undefined ? { driveId: previous.driveId, driveVersion: previous.driveVersion } : {}),
      unsaved: file.unsaved ?? file.source !== "drive",
    }];
    added++;
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return { workspace: { entries, folders: workspace.folders }, added, skipped };
}

/** Replaces every Drive file with a fresh load, keeping files from the computer and unsaved program output. */
export function replaceDriveFiles(workspace: Workspace, files: { path: string; data: Uint8Array; driveId: number; driveVersion: number }[]): AddResult {
  const kept: Workspace = { entries: workspace.entries.filter((entry) => entry.source !== "drive" && entry.unsaved), folders: workspace.folders };
  const fresh = files.filter((file) => !kept.entries.some((entry) => entry.path === file.path));
  return addFiles(kept, fresh.map((file) => ({ ...file, source: "drive" as const, unsaved: false })));
}

/** The files a Run copies in. `exclude` leaves out a Drive file (the program open in the editor). */
export function runFiles(workspace: Workspace, exclude?: number | null): WorkspaceFile[] {
  return workspace.entries
    .filter((entry) => exclude == null || entry.driveId !== exclude)
    .map((entry) => ({ path: entry.path, data: entry.data }));
}

/** Folds a Run's written and deleted files back in: written files are unsaved until saved to Drive. */
export function applyRun(workspace: Workspace, written: WorkspaceFile[] = [], removed: string[] = []): Workspace {
  const gone = new Set(removed);
  let next: Workspace = { entries: workspace.entries.filter((entry) => !gone.has(entry.path)), folders: workspace.folders };
  if (written.length) {
    next = addFiles(next, written.map((file) => {
      const previous = workspace.entries.find((entry) => entry.path === file.path);
      return { path: file.path, data: file.data, source: previous?.source === "drive" ? "drive" as const : previous?.source ?? "program", unsaved: true };
    })).workspace;
  }
  return next;
}

export function removeEntry(workspace: Workspace, path: string): Workspace {
  return { entries: workspace.entries.filter((entry) => entry.path !== path), folders: workspace.folders };
}

/** Makes an empty folder in the panel. */
export function addFolder(workspace: Workspace, path: string): { workspace: Workspace; problem: string | null } {
  const problem = pathProblem(workspace, path);
  if (problem) return { workspace, problem };
  return { workspace: { entries: workspace.entries, folders: [...workspace.folders, path].sort() }, problem: null };
}

/** After a save to Drive: the entry now matches that Drive file. */
export function markSaved(workspace: Workspace, path: string, driveId: number, driveVersion: number): Workspace {
  return {
    entries: workspace.entries.map((entry) => (entry.path === path ? { ...entry, driveId, driveVersion, unsaved: false } : entry)),
    folders: workspace.folders,
  };
}

/** Bytes from a Drive load: text as UTF-8, anything else from base64. */
export function loadedBytes(file: { text?: string; base64?: string }): Uint8Array {
  if (file.text !== undefined) return new TextEncoder().encode(file.text);
  const binary = atob(file.base64 ?? "");
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** True when a program probably reads or writes files, so a signed-in Run loads the Drive folder first (once). */
export function usesFiles(code: string): boolean {
  return /\bopen\s*\(|\bos\.(?:listdir|path|walk|scandir|makedirs|mkdir|remove|rename)\b|\bpathlib\b|\bcsv\.reader\b|\bshutil\b|\bglob\b/.test(code);
}

/**
 * After the editor saves a program to Drive: the Files panel's copy matches
 * it, with no reload (each reload is a request). The entry with that Drive
 * file keeps its folder and takes the saved name; otherwise the file joins at
 * `path`, replacing whatever was there.
 */
export function upsertSavedFile(workspace: Workspace, file: { path: string; data: Uint8Array; driveId: number; driveVersion: number }): Workspace {
  const saved = { data: file.data, source: "drive" as const, driveId: file.driveId, driveVersion: file.driveVersion, unsaved: false };
  const existing = workspace.entries.find((entry) => entry.driveId === file.driveId);
  if (existing) {
    const slash = existing.path.lastIndexOf("/");
    const path = (slash === -1 ? "" : existing.path.slice(0, slash + 1)) + file.path.slice(file.path.lastIndexOf("/") + 1);
    const entries = workspace.entries
      .filter((entry) => entry === existing || entry.path !== path)
      .map((entry) => (entry === existing ? { ...entry, ...saved, path } : entry));
    return { entries: entries.sort((a, b) => a.path.localeCompare(b.path)), folders: workspace.folders };
  }
  if (pathProblem(workspace, file.path, true)) return workspace;
  const others = workspace.entries.filter((entry) => entry.path !== file.path);
  if (others.length >= MAX_WORKSPACE_FILES || others.reduce((sum, entry) => sum + entry.data.byteLength, 0) + file.data.byteLength > MAX_WORKSPACE_BYTES) return workspace;
  return { entries: [...others, { path: file.path, ...saved }].sort((a, b) => a.path.localeCompare(b.path)), folders: workspace.folders };
}

/** The folders and files directly inside `folder` of the Files panel, folders first, each sorted by name. */
export function folderListing(workspace: Workspace, folder: string): { folders: string[]; files: WorkspaceEntry[] } {
  const inside = (path: string) => {
    const slash = path.lastIndexOf("/");
    return (slash === -1 ? "" : path.slice(0, slash)) === folder;
  };
  const byName = (a: string, b: string) => a.slice(a.lastIndexOf("/") + 1).localeCompare(b.slice(b.lastIndexOf("/") + 1), undefined, { sensitivity: "base" });
  return {
    folders: workspaceFolders(workspace).filter(inside).sort(byName),
    files: workspace.entries.filter((entry) => inside(entry.path)).sort((a, b) => byName(a.path, b.path)),
  };
}
