import { describe, expect, it } from "vite-plus/test";
import { childFolders, folderAncestry, isWithin, joinFolder, normalizeFolder, parentFolder, relativeTo } from "@/lib/drive-folders";

describe("Drive folder paths", () => {
  it("normalizes slashes, spaces and unusable characters, and refuses dots and depth", () => {
    expect(normalizeFolder("")).toBe("");
    expect(normalizeFolder(undefined)).toBe("");
    expect(normalizeFolder("/data//2022/")).toBe("data/2022");
    expect(normalizeFolder("data\\past  papers")).toBe("data/past papers");
    expect(normalizeFolder('a"b:c')).toBe("abc");
    expect(normalizeFolder("data/../secret")).toBeNull();
    expect(normalizeFolder("./data")).toBeNull();
    expect(normalizeFolder("a/b/c/d/e/f/g")).toBeNull();
    expect(normalizeFolder("x".repeat(61))).toBeNull();
  });
  it("walks folders", () => {
    expect(joinFolder("", "a")).toBe("a");
    expect(joinFolder("a", "b")).toBe("a/b");
    expect(parentFolder("a/b/c")).toBe("a/b");
    expect(parentFolder("a")).toBe("");
    expect(folderAncestry("a/b/c")).toEqual(["a", "a/b", "a/b/c"]);
    expect(isWithin("a/b", "a")).toBe(true);
    expect(isWithin("ab", "a")).toBe(false);
    expect(relativeTo("a/b/c.txt", "a")).toBe("b/c.txt");
    expect(childFolders(["data/2022/june", "notes", "Data2"], "")).toEqual(["data", "Data2", "notes"]);
    expect(childFolders(["data/2022/june"], "data")).toEqual(["data/2022"]);
  });
});
