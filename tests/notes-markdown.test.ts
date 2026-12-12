import { describe, expect, it } from "vite-plus/test";
import { notesFileName, notesToMarkdown, stripControl } from "../src/lib/notes-markdown";

const now = Date.UTC(2026, 11, 12);

describe("notes Markdown export", () => {
  it("names the file after the UTC date", () => {
    expect(notesFileName(now)).toBe("pylabs-notes-2026-12-12.md");
  });

  it("removes control characters but keeps tabs and line breaks", () => {
    expect(stripControl("a\u0000b\u001bc\u007fd\u0085e\tf\r\ng\rh")).toBe("abcde\tf\ng\nh");
  });

  it("writes a title, then a heading, link and body per note", () => {
    const text = notesToMarkdown([
      { title: "Loops", href: "/courses/python/loops/for", body: "range stops early\n\nremember", updatedAt: now },
      { title: "General", body: "plain", updatedAt: now },
    ], now, "https://example.test/");
    expect(text).toBe([
      "# My PyLabs notes",
      "",
      "Downloaded on 2026-12-12. 2 notes, the one you changed last on top.",
      "",
      "## Loops",
      "",
      "Page: <https://example.test/courses/python/loops/for>",
      "",
      "Last changed 2026-12-12.",
      "",
      "range stops early",
      "",
      "remember",
      "",
      "## General",
      "",
      "Last changed 2026-12-12.",
      "",
      "plain",
      "",
    ].join("\n"));
  });

  it("keeps a title on one heading line", () => {
    const text = notesToMarkdown([{ title: "A\n## injected", body: "x", updatedAt: now }], now, "https://example.test");
    expect(text.match(/^## /gm)).toHaveLength(1);
    expect(text).toContain("## A ## injected");
  });

  it("says when there are no notes", () => {
    expect(notesToMarkdown([], now, "https://example.test")).toContain("0 notes");
  });
});
