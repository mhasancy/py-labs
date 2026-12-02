import { describe, expect, it } from "vite-plus/test";
import { lessonCheatRows } from "@/lib/lesson-cheat-sheet";

describe("lessonCheatRows", () => {
  it("splits code from its trailing comment and ignores # inside quotes", () => {
    const syntax = [
      "```python",
      'print("text")           # show text',
      'print("a # b")          # a hash inside quotes',
      'name = "Ada"',
      "",
      "# a comment: Python skips this line",
      "# just a comment",
      "```",
    ].join("\n");
    expect(lessonCheatRows(syntax)).toEqual([
      { code: 'print("text")', note: "show text" },
      { code: 'print("a # b")', note: "a hash inside quotes" },
      { code: 'name = "Ada"', note: "" },
      { code: "# a comment", note: "Python skips this line" },
      { code: "# just a comment", note: "" },
    ]);
  });

  it("returns no rows without a Syntax block", () => {
    expect(lessonCheatRows(undefined)).toEqual([]);
    expect(lessonCheatRows("")).toEqual([]);
  });
});
