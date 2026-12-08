/** The uploader's batch limits and one-at-a-time queue. */
import { describe, expect, it, vi } from "vite-plus/test";
import { MAX_BATCH_BYTES, MAX_FILES_PER_BATCH } from "@/lib/upload-limits";
import { queueSummary, runUploadQueue, selectionProblem, type UploadOutcome } from "@/lib/upload-queue";

const files = (count: number, size: number) => Array.from({ length: count }, (_, i) => ({ name: `f${i}.py`, size }));
const done: UploadOutcome = { ok: true, status: 201, message: "uploaded." };

describe("selection limits", () => {
  it("refuses more than ten files", () => {
    expect(selectionProblem(files(MAX_FILES_PER_BATCH + 1, 1), [".py"])).toBe("You chose 11 files. Upload at most 10 at a time.");
  });

  it("refuses a selection over 25 MB in total and names that total", () => {
    expect(selectionProblem(files(2, 13 * 1024 * 1024), [".py"])).toBe("These 2 files add up to 26.0 MB. Upload at most 25 MB at a time.");
  });

  it("accepts ten files of exactly 25 MB together", () => {
    expect(selectionProblem(files(10, MAX_BATCH_BYTES / 10), [".py"])).toBeNull();
  });

  it("names the file that is empty or of a refused type", () => {
    expect(selectionProblem([{ name: "a.py", size: 1 }, { name: "b.exe", size: 1 }], [".py"])).toMatch(/^b\.exe: That file type/);
    expect(selectionProblem(files(1, 0), [".py"])).toBe("That file is empty.");
  });
});

describe("upload queue", () => {
  it.each([
    { name: "413", outcome: { ok: false, status: 413, message: "Too big." } },
    { name: "429", outcome: { ok: false, status: 429, message: "Slow down." } },
    { name: "full quota", outcome: { ok: false, status: 409, message: "Full.", stop: true } },
  ])("stops the rest on $name", async ({ outcome }) => {
    const send = vi.fn(async () => done).mockResolvedValueOnce(done).mockResolvedValueOnce(outcome);
    const items = await runUploadQueue(files(4, 1), send, () => {});
    expect(send).toHaveBeenCalledTimes(2);
    expect(items.map((item) => item.state)).toEqual(["done", "refused", "unsent", "unsent"]);
    expect(queueSummary(items)).toBe("1 of 4 files uploaded. 1 refused. 2 not sent.");
  });

  it("goes on past one refused file or a network failure, one at a time", async () => {
    let active = 0;
    const answers: Array<() => UploadOutcome> = [
      () => ({ ok: false, status: 409, message: "Executable." }),
      () => { throw new Error("offline"); },
      () => done,
    ];
    const items = await runUploadQueue(files(3, 1), async () => {
      expect(++active).toBe(1);
      await Promise.resolve();
      active--;
      return answers.shift()!();
    }, () => {});
    expect(items.map((item) => item.state)).toEqual(["refused", "refused", "done"]);
  });

  it("reports each finished file once", async () => {
    const finished: string[] = [];
    await runUploadQueue(files(2, 1), async () => done, (_items, row) => { if (row) finished.push(row.name); });
    expect(finished).toEqual(["f0.py", "f1.py"]);
  });
});
