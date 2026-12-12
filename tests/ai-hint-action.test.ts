/**
 * WI-14 AI hints: the server action against a real migrated SQLite database,
 * with a fake Workers AI binding. Every refusal falls back to the next written
 * hint, and nothing is spent once the budget or the learner's allowance is used.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { queryFixture } from "./db/queries/fixture";

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({
  user: { id: 1, name: "Learner 1", email: "learner1@example.com", role: "learner" } as { id: number } | null,
  left: 4,
  run: undefined as undefined | ((model: string, inputs: Record<string, unknown>) => Promise<unknown>),
}));
vi.mock("@/lib/session", () => ({ currentUser: vi.fn(async () => state.user) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(async () => true),
  takeAiHint: vi.fn(async () => state.left),
}));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: () => ({ env: state.run ? { AI: { run: state.run } } : {} }),
}));

const ID = "lab:lists:last-item";
const STARTER = "scores = [70, 85, 92]\nlast = scores[len(scores)]\nprint(\"Last score:\", last)\n";
const ERROR = "Traceback (most recent call last):\n  File \"main.py\", line 2\nIndexError: list index out of range";

let fixture: ReturnType<typeof queryFixture>;
let action: typeof import("../src/app/actions/ai-hint");

const hintsUsed = () =>
  (fixture.sqlite.prepare("SELECT hints_used FROM user_exercise_records WHERE user_id = 1 AND exercise_id = ?").get(ID) as { hints_used: number } | undefined)?.hints_used;
const reserved = () =>
  (fixture.sqlite.prepare("SELECT COALESCE(SUM(reserved), 0) AS n FROM ai_neuron_budget").get() as { n: number }).n;

beforeAll(async () => {
  fixture = queryFixture("ai-hint-action");
  action = await import("../src/app/actions/ai-hint");
});

afterAll(async () => {
  await fixture.close();
});

beforeEach(() => {
  Object.assign(process.env, {
    AI_HINTS_ENABLED: "true",
    AI_HINTS_MODEL: "@cf/ibm-granite/granite-4.0-h-micro",
    AI_DAILY_NEURON_CAP: "7000",
    AI_HINTS_PER_STUDENT_PER_DAY: "5",
    AI_MODEL_INPUT_NEURONS_PER_M: "1542",
    AI_MODEL_OUTPUT_NEURONS_PER_M: "10158",
  });
  state.user = { id: 1 };
  state.left = 4;
  state.run = vi.fn(async () => ({ response: "Look at line 2. Which index does the last item have?" }));
  fixture.sqlite.exec("DELETE FROM ai_neuron_budget; DELETE FROM ai_hint_cache; DELETE FROM user_exercise_records;");
});

describe("requestAiHint", () => {
  it("refuses a guest, an unknown exercise and oversized input", async () => {
    state.user = null;
    expect(await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 0 })).toEqual({ ok: false, message: "Sign in to get AI hints." });
    state.user = { id: 1 };
    expect(await action.requestAiHint({ exerciseId: "lab:nope:x", code: "", error: "", shown: 0 })).toEqual({ ok: false, message: "Unknown exercise." });
    expect((await action.requestAiHint({ exerciseId: ID, code: "x".repeat(4001), error: "", shown: 0 })).ok).toBe(false);
    expect((await action.requestAiHint({ exerciseId: ID, code: "", error: "", shown: 0, extra: 1 })).ok).toBe(false);
    expect(state.run).not.toHaveBeenCalled();
  });

  it("asks the model once, records the hint, caches it and serves the cache next time", async () => {
    const first = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 0 });
    expect(first).toEqual({ ok: true, data: { hint: "Look at line 2. Which index does the last item have?", source: "ai", left: 4 } });
    expect(state.run).toHaveBeenCalledTimes(1);
    const [model, inputs] = vi.mocked(state.run!).mock.calls[0];
    expect(model).toBe("@cf/ibm-granite/granite-4.0-h-micro");
    expect(inputs).toMatchObject({ max_tokens: 250, temperature: 0.2 });
    const sent = JSON.stringify(inputs);
    expect(sent).not.toContain("learner1@example.com");
    expect(sent).not.toContain("Learner 1");
    expect(hintsUsed()).toBe(1);
    expect(reserved()).toBeGreaterThan(0);
    const spent = reserved();

    const again = await action.requestAiHint({ exerciseId: ID, code: `${STARTER}   \n`, error: ERROR, shown: 0 });
    expect(again).toEqual({ ok: true, data: { hint: "Look at line 2. Which index does the last item have?", source: "cache" } });
    expect(state.run).toHaveBeenCalledTimes(1);
    expect(reserved()).toBe(spent);
  });

  it("gives the next written hint when switched off, without calling the model", async () => {
    process.env.AI_HINTS_ENABLED = "false";
    const result = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 1 });
    expect(result).toEqual({
      ok: true,
      message: "AI help is not available right now. Here is the next written hint.",
      data: { hint: "Index -1 is always the last item.", source: "written", index: 1 },
    });
    expect(hintsUsed()).toBe(2);
    expect(state.run).not.toHaveBeenCalled();
    const none = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 2 });
    expect(none.ok && none.data).toMatchObject({ source: "written" });
    expect(none.ok && none.data.index).toBeUndefined();
  });

  it("stays off when the cap is above the free-allowance limit", async () => {
    process.env.AI_DAILY_NEURON_CAP = "20000";
    const result = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 0 });
    expect(result.ok && result.data.source).toBe("written");
    expect(state.run).not.toHaveBeenCalled();
  });

  it("gives a written hint once the learner's daily AI hints are used", async () => {
    state.left = -1;
    const result = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 0 });
    expect(result).toMatchObject({ ok: true, message: "You have used today's AI hints. Here is the next written hint.", data: { source: "written", index: 0 } });
    expect(state.run).not.toHaveBeenCalled();
    expect(reserved()).toBe(0);
  });

  it("gives a written hint once the day's budget is used, without calling the model", async () => {
    process.env.AI_DAILY_NEURON_CAP = "3";
    const result = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 0 });
    expect(result).toMatchObject({ ok: true, message: "Free AI help is used up for today. Here is the next written hint.", data: { source: "written" } });
    expect(state.run).not.toHaveBeenCalled();
    expect(reserved()).toBe(0);
  });

  it("falls back when the model fails, has no binding or gives away the answer", async () => {
    state.run = vi.fn(async () => { throw new Error("upstream 503"); });
    const failed = await action.requestAiHint({ exerciseId: ID, code: STARTER, error: ERROR, shown: 0 });
    expect(failed).toMatchObject({ ok: true, message: "AI help is not available right now. Here is the next written hint.", data: { source: "written", index: 0 } });

    state.run = undefined;
    const unbound = await action.requestAiHint({ exerciseId: ID, code: `${STARTER}#2`, error: ERROR, shown: 1 });
    expect(unbound).toMatchObject({ ok: true, data: { source: "written", index: 1 } });

    state.run = vi.fn(async () => ({ choices: [{ message: { content: "Change line 2 to last = scores[-1] and run it." } }] }));
    const leaked = await action.requestAiHint({ exerciseId: ID, code: `${STARTER}#3`, error: ERROR, shown: 0 });
    expect(leaked.ok && leaked.data.source).toBe("written");
    expect(fixture.sqlite.prepare("SELECT COUNT(*) AS n FROM ai_hint_cache").get()).toEqual({ n: 0 });
  });

  it("does not use AI for trace tasks", async () => {
    const result = await action.requestAiHint({ exerciseId: "lab:for-loop:running-total", code: "", error: "", shown: 0 });
    expect(result.ok && result.data.source).toBe("written");
    expect(state.run).not.toHaveBeenCalled();
  });
});
