import { describe, expect, it, vi } from "vite-plus/test";

vi.mock("server-only", () => ({}));

describe("expanded drive file types", () => {
  it("accepts common web, archive and office families", async () => {
    const { describeExtension } = await import("@/lib/storage");
    for (const filename of [
      "index.html",
      "legacy.htm",
      "page.xhtml",
      "styles.css",
      "site.zip",
      "backup.rar",
      "essay.doc",
      "essay.docx",
      "scores.xls",
      "scores.xlsx",
      "slides.ppt",
      "slides.pptx",
      "notes.odt",
      "table.ods",
      "talk.odp",
    ]) {
      expect(describeExtension(filename), filename).toBeDefined();
    }
  });

  it("still refuses executable and extensionless uploads", async () => {
    const { describeExtension } = await import("@/lib/storage");
    expect(describeExtension("installer.exe")).toBeUndefined();
    expect(describeExtension("README")).toBeUndefined();
  });
});
