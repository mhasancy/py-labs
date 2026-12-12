import { describe, expect, it } from "vite-plus/test";
import { CHEATSHEETS, getCheatSheet, MODULES } from "@/content";
import { cheatSheetSnippet, cheatSheetSnippetId, numberedRows } from "@/lib/cheatsheet-snippet";

describe("cheat sheet snippets", () => {
  it("every module has exactly one sheet", () => {
    const sheetModules = CHEATSHEETS.map((sheet) => sheet.moduleId).sort();
    expect(sheetModules).toEqual(MODULES.map((module) => module.id).sort());
  });

  it("a known id returns that row's code and a file name", () => {
    const sheet = getCheatSheet("robust-code")!;
    const third = numberedRows(sheet)[2];
    expect(third.n).toBe(3);
    expect(cheatSheetSnippet(cheatSheetSnippetId("robust-code", 3))).toEqual({ name: "robust-code-3.py", code: third.row.code });
  });

  it("numbers rows across sections, so the last row of a sheet is reachable", () => {
    for (const sheet of CHEATSHEETS) {
      const rows = numberedRows(sheet);
      const last = rows.at(-1)!;
      expect(cheatSheetSnippet(cheatSheetSnippetId(sheet.moduleId, last.n))?.code).toBe(last.row.code);
      expect(cheatSheetSnippet(cheatSheetSnippetId(sheet.moduleId, last.n + 1))).toBeNull();
    }
  });

  it("an unknown or malformed id returns nothing", () => {
    for (const value of [
      undefined,
      null,
      42,
      ["cs:basics:1"],
      "",
      "cs:basics",
      "cs:basics:0",
      "cs:basics:01",
      "cs:basics:-1",
      "cs:basics:1000",
      "cs:no-such-module:1",
      "cs:BASICS:1",
      "cs:basics:1:2",
      " cs:basics:1",
      "cs:../basics:1",
      "file:basics:1",
      "print('hi')",
    ]) {
      expect(cheatSheetSnippet(value)).toBeNull();
    }
  });
});

describe("cheat sheet row layout", () => {
  it("does not reuse the Home row class, whose two-column grid squeezed the note and buttons on phones", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync("src/app/cheatsheets/[course]/[module]/page.tsx", "utf8");
    expect(page).not.toMatch(/className="sheet-row[\s"]/);
    expect(page).toContain('className="sheet-entry grid grid-cols-1');
    expect(readFileSync("src/app/globals.css", "utf8")).toContain(".cheatsheet-page .sheet-entry {");
  });
});
