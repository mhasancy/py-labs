import { afterAll, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./fixture";
vi.mock("server-only", () => ({}));
const fixture = queryFixture("files");
const files = await import("@/db/queries/files");
afterAll(() => fixture.close());

describe("file domain metadata and explicit sharing", () => {
  it("isolates metadata, renames without a PUT and requires reservations for replacement", async () => {
    const file = await files.insertFile({ userId: 1, name: "example.py", size: 4, mimeType: "text/plain", storageKey: "fixture/example", kind: "code" });
    expect((await files.listFiles(1)).map((row) => row.id)).toEqual([file.id]);
    expect(await files.listFiles(2)).toEqual([]);
    expect((await files.findUserFileByName(1, file.name))?.id).toBe(file.id);
    expect((await files.listUserCodeFiles(1)).map((row) => row.id)).toEqual([file.id]);
    await files.renameFile(file.id, "renamed.py");
    expect(await files.getFile(file.id)).toMatchObject({ name: "renamed.py", storageKey: "fixture/example" });
    await expect(files.updateFileContent(file.id, 1, "unreserved", 4)).rejects.toThrow("storage_version_conflict");
    await expect(files.updateFileContent(file.id, 1, "unreserved", 4, "renamed.py", 1)).rejects.toThrow("storage_version_conflict");
  });
  it("grants and revokes only explicit recipients including administrator opt-in", async () => {
    const file = (await files.listFiles(1))[0];
    expect(await files.canDownloadFile(file, { id: 2, role: "admin" })).toBe(false);
    await files.shareFileWithUser(file.id, 2);
    await files.shareFileWithUser(file.id, 2);
    expect(await files.canDownloadFile(file, { id: 2, role: "learner" })).toBe(true);
    expect(await files.canDownloadFile(file, { id: 3, role: "learner" })).toBe(false);
    expect(await files.listFileSharesForOwner(1)).toHaveLength(1);
    expect(await files.listFilesSharedWithUser(2, "learner")).toHaveLength(1);
    await files.shareFileWithAdmin(file.id);
    expect(await files.fileIsSharedWithAdmin(file.id)).toBe(true);
    expect(await files.canDownloadFile(file, { id: 3, role: "admin" })).toBe(true);
    expect(await files.listFilesSharedWithUser(3, "admin")).toHaveLength(1);
    await files.revokeFileShare(file.id, "user:2");
    expect(await files.fileIsSharedWithUser(file.id, 2)).toBe(false);
    await files.revokeFileShare(file.id, "admin");
    expect(await files.fileIsSharedWithAdmin(file.id)).toBe(false);
    expect(await files.listFilesSharedWithUser(3, "admin")).toEqual([]);
  });
  it("keeps storage totals and quota displays consistent when metadata is deleted", async () => {
    expect(await files.fileStorageSummary(1)).toEqual({ count: 1, bytes: 4 });
    expect(await files.adminStorageTotals()).toMatchObject({ count: 1, bytes: 4, shared: 0 });
    expect(await files.monthlyUploadBytes()).toBe(0);
    expect(await files.monthlyClassAOperationsCount()).toBe(0);
    expect(await files.recentUserUploadsCount(1)).toBe(0);
    const file = (await files.listFiles(1))[0];
    await files.deleteFileRow(file.id);
    expect(await files.getFile(file.id)).toBeUndefined();
    expect(await files.fileStorageSummary(1)).toEqual({ count: 0, bytes: 0 });
  });
  it("quarantines only reported files and resolves their reports", async () => {
    const quarantined = (id: number) =>
      (fixture.sqlite.prepare("SELECT quarantined FROM files WHERE id = ?").get(id) as { quarantined: number }).quarantined;
    const reported = await files.insertFile({ userId: 1, name: "reported.py", size: 1, mimeType: "text/plain", storageKey: "fixture/reported", kind: "code" });
    const other = await files.insertFile({ userId: 1, name: "other.py", size: 1, mimeType: "text/plain", storageKey: "fixture/other", kind: "code" });
    await files.insertFileReport(reported.id, 2, "Looks unsafe to open.");
    await files.insertFileReport(reported.id, 2, "A repeat report is ignored.");
    expect(await files.openFileReportsCount()).toBe(1);
    await files.moderateReportedFile(other.id, true);
    expect(quarantined(other.id)).toBe(0);
    await files.moderateReportedFile(reported.id, true);
    expect(quarantined(reported.id)).toBe(1);
    expect(await files.openFileReportsCount()).toBe(0);
    await files.liftFileQuarantine(reported.id);
    expect(quarantined(reported.id)).toBe(0);
  });
  it("marks a false-alarm report reviewed without quarantining the file", async () => {
    const quarantined = (id: number) =>
      (fixture.sqlite.prepare("SELECT quarantined FROM files WHERE id = ?").get(id) as { quarantined: number }).quarantined;
    const file = await files.insertFile({ userId: 1, name: "fine.py", size: 1, mimeType: "text/plain", storageKey: "fixture/fine", kind: "code" });
    await files.insertFileReport(file.id, 3, "I was not sure about this one.");
    expect(await files.openFileReportsCount()).toBe(1);
    expect(await files.dismissFileReports(file.id)).toBe(1);
    expect(await files.openFileReportsCount()).toBe(0);
    expect(quarantined(file.id)).toBe(0);
    // A second press closes nothing more.
    expect(await files.dismissFileReports(file.id)).toBe(0);
  });
});
