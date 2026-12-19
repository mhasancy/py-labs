import { describe, expect, it } from "vite-plus/test";
import { EMPTY_WORKSPACE, addFiles, addFolder, applyRun, loadedBytes, markSaved, replaceDriveFiles, runFiles, usesFiles, workspaceFolders } from "@/lib/playground-workspace";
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
