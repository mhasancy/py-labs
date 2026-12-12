/**
 * Guests practise Lab tasks: the browser list of passes, the two guest check
 * actions (verdict only, no database write, rate limited per connection), and
 * that the lesson Lab hands the guest path to its editor.
 */
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

process.env.PYLABS_DB = join(mkdtempSync(join(tmpdir(), "pylabs-guest-practice-")), "test.db");
vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({ currentUser: vi.fn(async () => null) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const rateLimit = vi.fn(async (_action: string, _identifier?: string) => true);
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: (action: string, identifier?: string) => rateLimit(action, identifier) }));

import { checkLabTaskAsGuest, checkLabTraceAsGuest } from "../src/app/actions/learn";
import { GUEST_PRACTICE_KEY, parseGuestPractice } from "../src/lib/guest-practice";
import { labTaskProgressId } from "../src/lib/lab-tasks";

type Task = { id: string; kind: string; solution: string; expectedOutput?: string; trace?: { rows: string[][] } };
const lesson = JSON.parse(readFileSync(join(__dirname, "..", "src", "content", "lessons", "lists.json"), "utf8")) as { labTasks: Task[] };
const predict = lesson.labTasks.find((task) => task.kind === "predict")!;
const trace = lesson.labTasks.find((task) => task.kind === "trace")!;
const read = (path: string) => readFileSync(join(__dirname, "..", path), "utf8");

beforeEach(() => {
  rateLimit.mockClear();
  rateLimit.mockImplementation(async () => true);
});

describe("guest pass list in the browser", () => {
  it("keeps only real Lab task ids, once each", () => {
    const id = labTaskProgressId("lists", predict.id);
    expect(parseGuestPractice(JSON.stringify([id, id, "lab:lists", "practice:x", 7, "lab:Bad:id"]))).toEqual([id]);
  });

  it("ignores missing, broken or wrongly shaped storage", () => {
    expect(parseGuestPractice(null)).toEqual([]);
    expect(parseGuestPractice("{not json")).toEqual([]);
    expect(parseGuestPractice(JSON.stringify({ id: "lab:lists:x" }))).toEqual([]);
  });

  it("uses its own storage key", () => {
    expect(GUEST_PRACTICE_KEY).toBe("pylabs_guest_practice");
  });
});

describe("guest Lab checks", () => {
  it("passes a right prediction and run without an account, and limits by connection only", async () => {
    const result = await checkLabTaskAsGuest({
      lessonId: labTaskProgressId("lists", predict.id),
      code: predict.solution,
      reportedOutput: predict.expectedOutput,
      prediction: predict.expectedOutput,
    });
    expect(result).toEqual({ ok: true, data: { passed: true } });
    expect(rateLimit).toHaveBeenCalledWith("guestPractice", undefined);
  });

  it("gives a verdict, not the answer, for a wrong prediction", async () => {
    const result = await checkLabTaskAsGuest({
      lessonId: labTaskProgressId("lists", predict.id),
      code: predict.solution,
      reportedOutput: predict.expectedOutput,
      prediction: "something else",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.passed).toBe(false);
    expect(JSON.stringify(result)).not.toContain(predict.expectedOutput!.split("\n")[0]);
  });

  it("refuses unknown ids and trace tasks on the code check", async () => {
    expect((await checkLabTaskAsGuest({ lessonId: "lab:lists:no-such-task", code: "print(1)" })).ok).toBe(false);
    expect((await checkLabTaskAsGuest({ lessonId: "practice:anything", code: "print(1)" })).ok).toBe(false);
    expect((await checkLabTaskAsGuest({ lessonId: labTaskProgressId("lists", trace.id), code: "print(1)" })).ok).toBe(false);
  });

  it("checks a trace table and returns only the wrong cells", async () => {
    const taskId = labTaskProgressId("lists", trace.id);
    expect(await checkLabTraceAsGuest({ taskId, cells: trace.trace!.rows })).toEqual({ ok: true, data: { passed: true, wrong: [] } });
    const empty = trace.trace!.rows.map((row) => row.map(() => ""));
    const result = await checkLabTraceAsGuest({ taskId, cells: empty });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.passed).toBe(false);
    expect(result.data.wrong.length).toBeGreaterThan(0);
    expect(Object.keys(result.data).sort()).toEqual(["passed", "wrong"]);
  });

  it("asks a busy connection to wait or sign in", async () => {
    rateLimit.mockImplementation(async () => false);
    const code = await checkLabTaskAsGuest({ lessonId: labTaskProgressId("lists", predict.id), code: "print(1)" });
    const table = await checkLabTraceAsGuest({ taskId: labTaskProgressId("lists", trace.id), cells: [] });
    for (const result of [code, table]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/sign in/i);
    }
  });
});

describe("lesson Lab guest path", () => {
  it("lets guests run code in the lesson Lab and keeps hints and answers behind sign-in", () => {
    const lab = read("src/components/lab/lesson-lab.tsx");
    expect(lab).toContain("guestRuns");
    expect(lab).toContain("checkLabTaskAsGuest");
    expect(lab).toContain("rememberGuestPass");
    const traceTask = read("src/components/lab/trace-task.tsx");
    expect(traceTask).toContain("checkLabTraceAsGuest");
    expect(traceTask).toContain('data-testid="trace-guest-help"');
  });

  it("keeps the sign-in gate on module Labs", () => {
    const modulePage = read("src/app/labs/[course]/[module]/page.tsx");
    expect(modulePage).toContain("Sign in to use this Lab");
    expect(modulePage).not.toContain("guestRuns");
  });
});
