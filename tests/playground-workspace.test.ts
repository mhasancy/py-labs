import { describe, expect, it } from "vite-plus/test";
import { EMPTY_WORKSPACE, addFiles, addFolder, applyRun, folderListing, loadedBytes, markSaved, replaceDriveFiles, runFiles, upsertSavedFile, usesFiles, workspaceFolders } from "@/lib/playground-workspace";
import { MAX_RETURNED_FILES, MAX_WORKSPACE_FILES, validRequest, validResponse, validWorkspaceFiles, validWorkspacePath } from "../runner/src/protocol";

const bytes = (text: string) => new TextEncoder().encode(text);
const id = "12345678-1234-4234-8234-123456789abc";

describe("runner workspace protocol", () => {
  it("accepts plain relative paths only", () => {
    expect(validWorkspacePath("passwords.txt")).toBe(true);
    expect(validWorkspacePath("data/2022/scores.csv")).toBe(true);
    for (const path of ["", "/etc/passwd", "../x", "a/./b", "a//b", "a\\b", "a/b/", " x.txt", "x\u0000"]) expect(validWorkspacePath(path), path).toBe(false);
  });
  it("refuses duplicate paths, a file that is also a folder, and too much", () => {
    expect(validWorkspaceFiles([{ path: "a.txt", data: bytes("1") }])).toBe(true);
    expect(validWorkspaceFiles([{ path: "a.txt", data: bytes("1") }, { path: "a.txt", data: bytes("2") }])).toBe(false);
    expect(validWorkspaceFiles([{ path: "a", data: bytes("1") }, { path: "a/b.txt", data: bytes("2") }])).toBe(false);
    expect(validWorkspaceFiles([{ path: "a.txt", data: "text" }])).toBe(false);
    expect(validWorkspaceFiles([{ path: "a.txt", data: bytes("1"), extra: 1 }])).toBe(false);
    expect(validWorkspaceFiles(Array.from({ length: MAX_WORKSPACE_FILES + 1 }, (_, n) => ({ path: `f${n}.txt`, data: bytes("x") })))).toBe(false);
  });
  it("carries files in a request and written files in a response", () => {
    expect(validRequest({ runId: id, code: "print(1)", timeoutMs: 5000, files: [{ path: "a.txt", data: bytes("1") }] })).toBe(true);
    expect(validRequest({ runId: id, code: "print(1)", timeoutMs: 5000, files: [{ path: "../a.txt", data: bytes("1") }] })).toBe(false);
    const result = { runId: id, stdout: "", stderr: "", exitCode: 0, timedOut: false };
    expect(validResponse({ ...result, files: [{ path: "out.txt", data: bytes("x") }], removed: ["a.txt"], filesDropped: 2 })).toBe(true);
    expect(validResponse({ ...result, files: Array.from({ length: MAX_RETURNED_FILES + 1 }, (_, n) => ({ path: `f${n}`, data: bytes("x") })) })).toBe(false);
    expect(validResponse({ ...result, removed: ["/abs"] })).toBe(false);
  });
});

describe("Playground Files panel", () => {
  it("adds files, keeps folders apart from files and leaves out what does not fit", () => {
    const first = addFiles(EMPTY_WORKSPACE, [
      { path: "passwords.txt", data: bytes("abc\n"), source: "computer" },
      { path: "data/scores.csv", data: bytes("1,2"), source: "computer" },
      { path: "data", data: bytes("x"), source: "computer" },
    ]);
    expect(first.added).toBe(2);
    expect(first.skipped).toHaveLength(1);
    expect(workspaceFolders(first.workspace)).toEqual(["data"]);
    expect(addFolder(first.workspace, "passwords.txt").problem).not.toBeNull();
    expect(addFolder(first.workspace, "out/2022").workspace.folders).toEqual(["out/2022"]);
    const many = addFiles(EMPTY_WORKSPACE, Array.from({ length: MAX_WORKSPACE_FILES + 2 }, (_, n) => ({ path: `f${n}.txt`, data: bytes("x"), source: "computer" as const })));
    expect(many.added).toBe(MAX_WORKSPACE_FILES);
    expect(many.skipped).toHaveLength(2);
  });
  it("folds a run's written and deleted files back in, and leaves out the open program", () => {
    const loaded = replaceDriveFiles(EMPTY_WORKSPACE, [
      { path: "main.py", data: bytes("print(1)"), driveId: 7, driveVersion: 1 },
      { path: "passwords.txt", data: bytes("a"), driveId: 8, driveVersion: 3 },
    ]).workspace;
    expect(runFiles(loaded, 7).map((file) => file.path)).toEqual(["passwords.txt"]);
    const after = applyRun(loaded, [{ path: "passwords.txt", data: bytes("b") }, { path: "report.txt", data: bytes("done") }], ["main.py"]);
    expect(after.entries.map((entry) => [entry.path, entry.source, entry.unsaved, entry.driveId])).toEqual([
      ["passwords.txt", "drive", true, 8],
      ["report.txt", "program", true, undefined],
    ]);
    const saved = markSaved(after, "report.txt", 9, 1);
    expect(saved.entries.find((entry) => entry.path === "report.txt")).toMatchObject({ unsaved: false, driveId: 9 });
    // A new Drive load keeps unsaved work and replaces the rest.
    const reloaded = replaceDriveFiles(after, [{ path: "passwords.txt", data: bytes("fresh"), driveId: 8, driveVersion: 4 }]).workspace;
    expect(new TextDecoder().decode(reloaded.entries.find((entry) => entry.path === "report.txt")!.data)).toBe("done");
  });
  it("reads loaded text and base64, and spots programs that use files", () => {
    expect(new TextDecoder().decode(loadedBytes({ text: "héllo" }))).toBe("héllo");
    expect([...loadedBytes({ base64: "AP8=" })]).toEqual([0, 255]);
    expect(usesFiles('f = open("passwords.txt", "r")')).toBe(true);
    expect(usesFiles("import os\nprint(os.listdir())")).toBe(true);
    expect(usesFiles('print("hello")')).toBe(false);
  });
});

describe("Files panel browsing and saves", () => {
  const ws = addFiles(addFolder(EMPTY_WORKSPACE, "empty").workspace, [
    { path: "main.py", data: bytes("print(1)"), source: "drive", driveId: 1, driveVersion: 1, unsaved: false },
    { path: "Data/b.txt", data: bytes("b"), source: "computer", unsaved: true },
    { path: "Data/a.txt", data: bytes("a"), source: "computer", unsaved: true },
    { path: "Data/old/x.csv", data: bytes("x"), source: "computer", unsaved: true },
  ]).workspace;

  it("lists one folder at a time, folders first, as a file browser does", () => {
    expect(folderListing(ws, "")).toEqual({ folders: ["Data", "empty"], files: [ws.entries.find((e) => e.path === "main.py")] });
    const data = folderListing(ws, "Data");
    expect(data.folders).toEqual(["Data/old"]);
    expect(data.files.map((e) => e.path)).toEqual(["Data/a.txt", "Data/b.txt"]);
    expect(folderListing(ws, "empty")).toEqual({ folders: [], files: [] });
  });

  it("updates the saved program in place, with no reload", () => {
    const next = upsertSavedFile(ws, { path: "main.py", data: bytes("print(2)"), driveId: 1, driveVersion: 2 });
    const entry = next.entries.find((e) => e.driveId === 1)!;
    expect(new TextDecoder().decode(entry.data)).toBe("print(2)");
    expect(entry).toMatchObject({ path: "main.py", driveVersion: 2, unsaved: false, source: "drive" });
  });

  it("keeps a renamed program in its folder and adds a new one where it was saved", () => {
    const inFolder = upsertSavedFile(ws, { path: "Data/new.py", data: bytes("n"), driveId: 9, driveVersion: 1 });
    expect(inFolder.entries.find((e) => e.driveId === 9)?.path).toBe("Data/new.py");
    const renamed = upsertSavedFile(inFolder, { path: "renamed.py", data: bytes("n"), driveId: 9, driveVersion: 2 });
    expect(renamed.entries.find((e) => e.driveId === 9)?.path).toBe("Data/renamed.py");
    expect(renamed.entries.some((e) => e.path === "Data/new.py")).toBe(false);
  });

  it("never lets a save put a file where a folder is", () => {
    expect(upsertSavedFile(ws, { path: "Data", data: bytes("x"), driveId: 5, driveVersion: 1 })).toBe(ws);
  });
});
