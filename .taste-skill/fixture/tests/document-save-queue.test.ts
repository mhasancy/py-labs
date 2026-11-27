import { describe, expect, it, vi } from "vite-plus/test";
import { DocumentSaveQueue } from "@/lib/document-save-queue";

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}

async function flushDispatch() {
  // Let completion handlers dispatch any queued job without wall-clock timers.
  for (let index = 0; index < 6; index += 1) await Promise.resolve();
}

describe("document save queue", () => {
  it("never overlaps server saves and remains busy until the last issued save settles", async () => {
    const queue = new DocumentSaveQueue();
    const first = deferred(); const second = deferred();
    const calls: string[] = [];
    let active = 0; let highestActive = 0;
    const work = (name: string, completion: Promise<void>) => async () => {
      calls.push(name); active += 1; highestActive = Math.max(highestActive, active);
      await completion; active -= 1;
    };
    expect(queue.busy).toBe(false);
    const saveOne = queue.enqueue(work("first", first.promise));
    const saveTwo = queue.enqueue(work("second", second.promise));
    await flushDispatch();
    expect(queue.busy).toBe(true); expect(calls).toEqual(["first"]);
    first.resolve(); await saveOne; await flushDispatch();
    expect(calls).toEqual(["first", "second"]); expect(queue.busy).toBe(true);
    second.resolve(); await saveTwo; await flushDispatch();
    expect(highestActive).toBe(1); expect(active).toBe(0); expect(queue.busy).toBe(false);
  });

  it("ignores a delayed file A result after switching to B without overlapping their server requests", async () => {
    const queue = new DocumentSaveQueue(); const oldResponse = deferred();
    let identity = { id: "file-a", version: 2 }; const written: string[] = [];
    let oldIsCurrent!: () => boolean;
    const oldSave = queue.enqueue(async ({ isCurrent }) => {
      oldIsCurrent = isCurrent; written.push(identity.id); await oldResponse.promise;
      if (isCurrent()) identity = { id: "file-a", version: 3 };
    });
    await flushDispatch(); expect(oldIsCurrent()).toBe(true);
    expect(queue.busy).toBe(true); expect(queue.currentBusy).toBe(true);
    const staleQueued = vi.fn(async () => { written.push("obsolete-a-draft"); });
    const staleSave = queue.enqueue(staleQueued);
    queue.invalidate(); identity = { id: "file-b", version: 8 };
    expect(oldIsCurrent()).toBe(false);
    expect(queue.busy).toBe(true); expect(queue.currentBusy).toBe(false);
    await staleSave;
    const currentSave = queue.enqueue(async ({ isCurrent }) => {
      expect(queue.busy).toBe(true); expect(queue.currentBusy).toBe(true);
      written.push(identity.id);
      if (isCurrent()) identity = { ...identity, version: identity.version + 1 };
    });
    await flushDispatch(); expect(written).toEqual(["file-a"]);
    oldResponse.resolve(); await oldSave; await currentSave;
    expect(staleQueued).not.toHaveBeenCalled();
    expect(written).toEqual(["file-a", "file-b"]);
    expect(identity).toEqual({ id: "file-b", version: 9 });
  });

  it("coalesces pending autosaves to the latest request and resolves discarded requests", async () => {
    const queue = new DocumentSaveQueue(); const active = deferred();
    const initial = queue.enqueue(async () => { await active.promise; });
    const superseded = vi.fn(async () => {}); const newest = vi.fn(async () => {});
    const discarded = queue.enqueue(superseded);
    const final = queue.enqueue(newest);
    await discarded; expect(superseded).not.toHaveBeenCalled();
    expect(newest).not.toHaveBeenCalled();
    active.resolve(); await initial; await final;
    expect(newest).toHaveBeenCalledOnce();
  });

  it("lets a manual save supersede pending autosave and prevents subsequent autosave from replacing it", async () => {
    const queue = new DocumentSaveQueue(); const active = deferred();
    const initial = queue.enqueue(async () => { await active.promise; });
    const oldAuto = vi.fn(async () => {}); const manual = vi.fn(async () => {});
    const lateAuto = vi.fn(async () => {});
    const discardedAuto = queue.enqueue(oldAuto, 0);
    const requestedManual = queue.enqueue(manual, 1);
    const skippedAuto = queue.enqueue(lateAuto, 0);
    await discardedAuto; await skippedAuto;
    active.resolve(); await initial; await requestedManual;
    expect(oldAuto).not.toHaveBeenCalled(); expect(lateAuto).not.toHaveBeenCalled();
    expect(manual).toHaveBeenCalledOnce();
  });

  it("coalesces same-priority manual saves without preempting an already issued save", async () => {
    const queue = new DocumentSaveQueue(); const active = deferred();
    const initial = queue.enqueue(async () => { await active.promise; }, 1);
    const oldManual = vi.fn(async () => {}); const latestManual = vi.fn(async () => {});
    const old = queue.enqueue(oldManual, 1); const latest = queue.enqueue(latestManual, 1);
    await old; expect(oldManual).not.toHaveBeenCalled(); expect(latestManual).not.toHaveBeenCalled();
    active.resolve(); await initial; await latest;
    expect(latestManual).toHaveBeenCalledOnce();
  });

  it("reads the latest server-issued identity and CAS version when a queued save dispatches", async () => {
    const queue = new DocumentSaveQueue(); const firstResponse = deferred();
    let identity: { id: string | null; version: number } = { id: null, version: 0 };
    const requests: Array<{ id: string | null; version: number }> = [];
    const initial = queue.enqueue(async ({ isCurrent }) => {
      requests.push({ ...identity }); await firstResponse.promise;
      if (isCurrent()) identity = { id: "created-file", version: 1 };
    });
    const followUp = queue.enqueue(async ({ isCurrent }) => {
      requests.push({ ...identity });
      if (isCurrent()) identity = { ...identity, version: 2 };
    });
    firstResponse.resolve(); await initial; await followUp;
    expect(requests).toEqual([{ id: null, version: 0 }, { id: "created-file", version: 1 }]);
    expect(identity).toEqual({ id: "created-file", version: 2 });
  });

  it("drops disposed requests and cannot make old results current again after effect remount", async () => {
    const queue = new DocumentSaveQueue(); const oldResponse = deferred();
    let oldIsCurrent!: () => boolean; const published: string[] = [];
    const initial = queue.enqueue(async ({ isCurrent }) => {
      oldIsCurrent = isCurrent; await oldResponse.promise;
      if (isCurrent()) published.push("unmounted-save");
    });
    await flushDispatch();
    const pending = vi.fn(async () => {}); const pendingSave = queue.enqueue(pending);
    queue.dispose(); await pendingSave;
    const disposedWork = vi.fn(async () => {}); await queue.enqueue(disposedWork);
    expect(oldIsCurrent()).toBe(false); expect(queue.busy).toBe(true);
    expect(queue.currentBusy).toBe(false);
    queue.activate(); expect(oldIsCurrent()).toBe(false);
    const remounted = queue.enqueue(async ({ isCurrent }) => { if (isCurrent()) published.push("remounted-save"); });
    await flushDispatch(); expect(published).toEqual([]);
    oldResponse.resolve(); await initial; await remounted; await flushDispatch();
    expect(pending).not.toHaveBeenCalled(); expect(disposedWork).not.toHaveBeenCalled();
    expect(published).toEqual(["remounted-save"]); expect(queue.busy).toBe(false);
  });

  it("rejects a failed save while draining the latest queued request", async () => {
    const queue = new DocumentSaveQueue(); const failure = deferred();
    const initial = queue.enqueue(async () => { await failure.promise; });
    const expectedFailure = expect(initial).rejects.toThrow("storage unavailable");
    const next = vi.fn(async () => {}); const nextSave = queue.enqueue(next);
    failure.reject(new Error("storage unavailable"));
    await expectedFailure; await nextSave; await flushDispatch();
    expect(next).toHaveBeenCalledOnce(); expect(queue.busy).toBe(false);
    const retry = vi.fn(async () => {}); await queue.enqueue(retry);
    expect(retry).toHaveBeenCalledOnce();
  });
});
