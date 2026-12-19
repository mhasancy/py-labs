import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

// Gate G5 (owner 2026-12-19): Ctrl K opens a palette that no page carries until it is asked for.
describe("command palette", () => {
  it("loads only on demand from the header search", () => {
    const search = read("src/components/search-typewriter.tsx");
    expect(search).toContain('import("./command-palette")');
    expect(search).not.toMatch(/from ["']\.\/command-palette["']/);
    // Only a type comes from the guide entries here; their text loads with the palette.
    expect(search).not.toMatch(/^import \{[^}]*\} from ["']@\/lib\/guide\/entries["']/m);
  });

  it("never takes a key from fields, editors or dialogs", () => {
    const search = read("src/components/search-typewriter.tsx");
    for (const guard of ["INPUT", "TEXTAREA", "SELECT", "isContentEditable", ".cm-editor", "[role='dialog']"]) {
      expect(search).toContain(guard);
    }
  });

  it("offers a whole-course search first and searches the guide's parts", () => {
    const palette = read("src/components/command-palette.tsx");
    expect(palette).toContain('id: "search-all"');
    expect(palette).toContain("featureSearch(");
    expect(palette).toMatch(/return \[searchAll, \.\.\.parts, \.\.\.quick\]/);
  });
});
