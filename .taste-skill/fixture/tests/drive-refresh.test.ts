import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

let drive: typeof import("@/lib/drive-refresh");
beforeEach(async () => {
  vi.resetModules();
  drive = await import("@/lib/drive-refresh");
});

describe("same-tab Drive refresh", () => {
  it("preserves a dirty save while Playground is open and refreshes Drive once per new revision", () => {
    const refresh = vi.fn();
    expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(false);
    drive.markDriveDirty();
    expect(drive.refreshDriveIfDirty("/playground", refresh)).toBe(false);
    expect(refresh).not.toHaveBeenCalled();
    expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledOnce();
    expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(false);
    drive.markDriveDirty();
    expect(drive.refreshDriveIfDirty("/files/", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it.each(["/files-shared", "/files/document", "/files/document/", "/profile/files", "/playground", "/"]) (
    "does not consume the dirty revision on %s", (pathname) => {
      const refresh = vi.fn(); drive.markDriveDirty();
      expect(drive.refreshDriveIfDirty(pathname, refresh)).toBe(false);
      expect(refresh).not.toHaveBeenCalled();
      expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(true);
      expect(refresh).toHaveBeenCalledOnce();
    },
  );

  it("notifies subscribers and honors unsubscribe without letting an observer failure break saving", () => {
    const broken = vi.fn(() => { throw new Error("view unavailable"); });
    const observer = vi.fn();
    const removeBroken = drive.subscribeDriveChanges(broken);
    const removeObserver = drive.subscribeDriveChanges(observer);
    expect(() => drive.markDriveDirty()).not.toThrow();
    expect(broken).toHaveBeenCalledOnce(); expect(observer).toHaveBeenCalledOnce();
    removeObserver(); removeObserver();
    expect(() => drive.markDriveDirty()).not.toThrow();
    expect(observer).toHaveBeenCalledOnce(); expect(broken).toHaveBeenCalledTimes(2);
    removeBroken(); drive.markDriveDirty();
    expect(broken).toHaveBeenCalledTimes(2);
    expect(drive.refreshDriveIfDirty("/files", vi.fn())).toBe(true);
  });

  it("preserves a dirty revision for retry when refreshing throws synchronously", () => {
    drive.markDriveDirty();
    const failed = vi.fn(() => { throw new Error("navigation unavailable"); });
    expect(() => drive.refreshDriveIfDirty("/files", failed)).toThrow("navigation unavailable");
    const retry = vi.fn();
    expect(drive.refreshDriveIfDirty("/files", retry)).toBe(true);
    expect(drive.refreshDriveIfDirty("/files", retry)).toBe(false);
    expect(failed).toHaveBeenCalledOnce(); expect(retry).toHaveBeenCalledOnce();
  });

  it("does not repeat a refresh when its callback reenters without a new save", () => {
    drive.markDriveDirty(); const nested = vi.fn();
    const refresh = vi.fn(() => {
      expect(drive.refreshDriveIfDirty("/files", nested)).toBe(false);
    });
    expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(true);
    expect(refresh).toHaveBeenCalledOnce(); expect(nested).not.toHaveBeenCalled();
    expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(false);
  });

  it("keeps a save made during the refresh callback pending for the next refresh", () => {
    drive.markDriveDirty();
    const refresh = vi.fn(() => { drive.markDriveDirty(); });
    expect(drive.refreshDriveIfDirty("/files", refresh)).toBe(true);
    const next = vi.fn();
    expect(drive.refreshDriveIfDirty("/files", next)).toBe(true);
    expect(drive.refreshDriveIfDirty("/files", next)).toBe(false);
    expect(refresh).toHaveBeenCalledOnce(); expect(next).toHaveBeenCalledOnce();
  });
});
