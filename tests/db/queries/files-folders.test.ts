import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("files-folders");
const files = await import("@/db/queries/files");
afterAll(() => fixture.close());

describe("Drive folders (migration 0051)", () => {
  it("makes a folder with the folders on its way, lists them and deletes only empty ones", async () => {
    expect(await files.listFolders(1)).toEqual([]);
    expect(await files.createFolder(1, "data/2022")).toBe("ok");
    expect(await files.listFolders(1)).toEqual(["data", "data/2022"]);
    expect(await files.listFolders(2)).toEqual([]);
    const file = await files.insertFile({ userId: 1, name: "passwords.txt", size: 12, mimeType: "text/plain", storageKey: "fixture/passwords", kind: "text" });
    expect(await files.moveFileToFolder(1, file.id, "data/2022")).toBe(true);
    expect(await files.moveFileToFolder(2, file.id, "data")).toBe(false);
    expect((await files.getFile(file.id))?.folder).toBe("data/2022");
    expect(await files.deleteEmptyFolder(1, "data")).toBe(false);
    expect(await files.listFolders(1)).toEqual(["data", "data/2022"]);
    expect(await files.moveFileToFolder(1, file.id, "")).toBe(true);
    expect(await files.deleteEmptyFolder(1, "data")).toBe(true);
    expect(await files.listFolders(1)).toEqual([]);
  });
  it("treats % and _ in folder names literally", async () => {
    await files.createFolder(1, "a_b");
    await files.createFolder(1, "a%");
    const file = await files.insertFile({ userId: 1, name: "x.txt", size: 1, mimeType: "text/plain", storageKey: "fixture/x", kind: "text" });
    await files.moveFileToFolder(1, file.id, "a%");
    expect(await files.deleteEmptyFolder(1, "a_b")).toBe(true);
    expect(await files.listFolders(1)).toContain("a%");
  });
  it("lists a folder tree for the Playground, smallest first, and finds names per folder", async () => {
    const big = await files.insertFile({ userId: 3, name: "big.csv", size: 900, mimeType: "text/csv", storageKey: "fixture/big", kind: "data" });
    const small = await files.insertFile({ userId: 3, name: "small.txt", size: 10, mimeType: "text/plain", storageKey: "fixture/small", kind: "text" });
    const outside = await files.insertFile({ userId: 3, name: "small.txt", size: 5, mimeType: "text/plain", storageKey: "fixture/outside", kind: "text" });
    await files.moveFileToFolder(3, big.id, "work");
    await files.moveFileToFolder(3, small.id, "work/data");
    const tree = await files.listFolderTreeFiles(3, "work", 50);
    expect(tree.map((row) => row.id)).toEqual([small.id, big.id]);
    expect(tree[0]).toMatchObject({ folder: "work/data", storageKey: "fixture/small" });
    expect((await files.listFolderTreeFiles(3, "", 50)).map((row) => row.id)).toEqual([outside.id, small.id, big.id]);
    expect((await files.findUserFileByName(3, "small.txt", "work/data"))?.id).toBe(small.id);
    expect((await files.findUserFileByName(3, "small.txt"))?.id).toBe(outside.id);
    expect((await files.listFiles(3, { folder: "work" })).map((row) => row.id)).toEqual([big.id]);
  });
});
