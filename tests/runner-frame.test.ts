import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { MAX_INPUT_WAIT_MS, MAX_PREPARE_MS, MAX_RUN_LIFETIME_MS, MAX_STDIN_BYTES, PROTOCOL } from "../runner/src/protocol";

const APP = "https://app.example.com";
const ID = "11111111-1111-4111-8111-111111111111";
const SESSION = "22222222-2222-4222-8222-222222222222";
const TOKEN = "33333333-3333-4333-8333-333333333333";
type Message = Record<string, unknown>;
function harness() {
  const sent: Message[] = [];
  const listeners = new Map<string, (event: MessageEvent<unknown>) => void>();
  const parent = { postMessage: vi.fn((message: Message) => sent.push(message)) };
  class FakeWorker {
    static instances: FakeWorker[] = [];
    listeners = new Map<string, (event: MessageEvent<unknown>) => void>();
    terminated = false;
    autoPong = true;
    posted: Message[] = [];
    constructor() { FakeWorker.instances.push(this); }
    addEventListener(name: string, callback: (event: MessageEvent<unknown>) => void) { this.listeners.set(name, callback); }
    postMessage(message: Message) {
      this.posted.push(message);
      if (this.autoPong && message.kind === "input-ping") setTimeout(() => this.emit({ ...message, kind: "input-pong" }), 0);
    }
    terminate() { this.terminated = true; }
    emit(data: Message) { this.listeners.get("message")?.({ data } as MessageEvent<unknown>); }
  }
  vi.stubGlobal("document", { querySelector: () => ({ content: JSON.stringify([APP]) }) });
  vi.stubGlobal("window", { parent, addEventListener: (name: string, callback: (event: MessageEvent<unknown>) => void) => listeners.set(name, callback) });
  vi.stubGlobal("Worker", FakeWorker);
  const message = (kind: string, fields: Message = {}, origin = APP, source: unknown = parent) => listeners.get("message")?.({ data: { protocol: PROTOCOL, sessionId: SESSION, token: TOKEN, kind, ...fields }, origin, source } as MessageEvent<unknown>);
  const start = (interactive = true, code = "input('name')") => {
    message("init");
    message("execute", { runId: ID, request: { runId: ID, code, timeoutMs: 5000, interactive } });
    const worker = FakeWorker.instances.at(-1)!;
    worker.emit({ kind: "ready", interactiveInput: true });
    return worker;
  };
  const ask = (worker: FakeWorker, index = 0) => {
    const input = { runId: ID, promptId: crypto.randomUUID(), prompt: "Name: ", index };
    worker.emit({ kind: "input", input });
    return input;
  };
  const answer = (input: ReturnType<typeof ask>, value = "Ada") => message("input-answer", { runId: ID, answer: { runId: ID, promptId: input.promptId, value } });
  const resume = (worker: FakeWorker, input: ReturnType<typeof ask>) => worker.emit({ kind: "resumed", runId: ID, promptId: input.promptId });
  const result = () => sent.filter((item) => item.kind === "result").at(-1)?.result as Message | undefined;
  return { start, message, ask, answer, resume, result, sent, FakeWorker, parent };
}

describe("trusted runner coordinator input state and watchdogs", () => {
  let fake: ReturnType<typeof harness>;
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
    vi.resetModules();
    fake = harness();
    await import("../runner/src/frame");
  });
  afterEach(() => {
    fake.message("dispose");
    vi.clearAllTimers();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("does not create a worker on init and carries readiness capabilities", () => {
    fake.message("init");
    expect(fake.FakeWorker.instances).toHaveLength(0);
    fake.message("prepare");
    const worker = fake.FakeWorker.instances[0];
    worker.emit({ kind: "ready", interactiveInput: false });
    expect(fake.sent.at(-1)).toMatchObject({ kind: "prepared", interactiveInput: false });
  });

  it("continues multiple prompts in one worker and only final completion disposes it", () => {
    const worker = fake.start();
    for (let index = 0; index < 2; index++) {
      const input = fake.ask(worker, index);
      expect(fake.result()).toBeUndefined();
      fake.answer(input, index === 0 ? "" : "Grace");
      fake.resume(worker, input);
      expect(worker.terminated).toBe(false);
    }
    expect(fake.FakeWorker.instances).toHaveLength(1);
    expect(fake.sent.filter((item) => item.kind === "started")).toHaveLength(1);
    expect(fake.sent.filter((item) => item.kind === "resumed")).toHaveLength(2);
    worker.emit({ kind: "result", result: { runId: ID, stdout: "done", stderr: "", exitCode: 0, timedOut: false } });
    expect(fake.result()?.stdout).toBe("done");
    expect(worker.terminated).toBe(true);
  });

  it("rejects wrong origins, sources, runs, prompts and duplicate answers", () => {
    const worker = fake.start();
    const input = fake.ask(worker);
    const fields = { runId: ID, answer: { runId: ID, promptId: input.promptId, value: "Ada" } };
    fake.message("input-answer", fields, "https://other.example.com");
    fake.message("input-answer", fields, APP, {});
    fake.message("input-answer", { ...fields, token: ID });
    fake.message("input-answer", { ...fields, runId: SESSION });
    fake.message("input-answer", { ...fields, answer: { ...fields.answer, promptId: SESSION } });
    worker.emit({ kind: "resumed", runId: ID, promptId: input.promptId });
    expect(worker.posted.filter((item) => item.kind === "input-answer")).toHaveLength(0);
    expect(fake.sent.filter((item) => item.kind === "resumed")).toHaveLength(0);
    fake.answer(input);
    fake.answer(input);
    fake.resume(worker, input);
    fake.answer(input);
    expect(worker.posted.filter((item) => item.kind === "input-answer")).toHaveLength(1);
    expect(fake.sent.filter((item) => item.kind === "resumed")).toHaveLength(1);
  });

  it("pauses the accumulated active budget while waiting and resumes it on answer delivery", async () => {
    const worker = fake.start();
    await vi.advanceTimersByTimeAsync(3000);
    const input = fake.ask(worker);
    await vi.advanceTimersByTimeAsync(30000);
    expect(worker.terminated).toBe(false);
    fake.answer(input);
    // Deliberately omit resumed: a worker cannot postpone the active watchdog.
    await vi.advanceTimersByTimeAsync(1999);
    expect(worker.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(worker.terminated).toBe(true);
    expect(fake.result()).toMatchObject({ timedOut: true, exitCode: 124 });
  });

  it("terminates an abandoned prompt even when heartbeat replies stay healthy", async () => {
    const worker = fake.start();
    fake.ask(worker);
    await vi.advanceTimersByTimeAsync(MAX_INPUT_WAIT_MS);
    expect(worker.terminated).toBe(true);
    expect(fake.result()?.stderr).toContain("Input timed out");
  });

  it("keeps an absolute lifetime cap across multiple legitimate input pauses", async () => {
    const worker = fake.start();
    for (let index = 0; index < 2; index++) {
      const input = fake.ask(worker, index);
      await vi.advanceTimersByTimeAsync(100000);
      fake.answer(input);
      fake.resume(worker, input);
    }
    fake.ask(worker, 2);
    await vi.advanceTimersByTimeAsync(MAX_RUN_LIFETIME_MS - 200000);
    expect(worker.terminated).toBe(true);
    expect(fake.result()?.stderr).toContain("maximum session duration");
  });

  it("kills forged waiting that cannot answer an unpredictable liveness challenge", async () => {
    const worker = fake.start();
    worker.autoPong = false;
    const input = fake.ask(worker);
    worker.emit({ kind: "input-pong", runId: ID, promptId: input.promptId, nonce: ID });
    await vi.advanceTimersByTimeAsync(5000);
    expect(worker.terminated).toBe(true);
    expect(fake.result()?.stderr).toContain("stopped responding");
  });

  it("accounts for the total answer bytes including every newline", () => {
    const worker = fake.start();
    const first = fake.ask(worker);
    fake.answer(first, "a".repeat(MAX_STDIN_BYTES - 1));
    fake.resume(worker, first);
    const second = fake.ask(worker, 1);
    fake.answer(second, "");
    expect(worker.terminated).toBe(true);
    expect(fake.result()?.stderr).toContain("input size limit");
  });

  it("rejects prompt events in batch mode", () => {
    const worker = fake.start(false);
    fake.ask(worker);
    expect(fake.sent.filter((item) => item.kind === "input")).toHaveLength(0);
    fake.message("dispose");
    expect(worker.terminated).toBe(true);
  });

  it("rejects out-of-sequence and competing prompt events", () => {
    const worker = fake.start();
    fake.ask(worker, 1);
    expect(fake.sent.filter((item) => item.kind === "input")).toHaveLength(0);
    const current = fake.ask(worker, 0);
    fake.ask(worker, 1);
    expect(fake.sent.filter((item) => item.kind === "input")).toHaveLength(1);
    fake.answer(current);
    fake.resume(worker, current);
    fake.ask(worker, 0);
    expect(fake.sent.filter((item) => item.kind === "input")).toHaveLength(1);
    fake.ask(worker, 1);
    expect(fake.sent.filter((item) => item.kind === "input")).toHaveLength(2);
  });

  it("stops a suspended run without allocating a replacement worker", async () => {
    const worker = fake.start();
    fake.ask(worker);
    fake.message("stop", { runId: ID });
    await vi.advanceTimersByTimeAsync(MAX_RUN_LIFETIME_MS);
    expect(worker.terminated).toBe(true);
    expect(fake.FakeWorker.instances).toHaveLength(1);
    expect(fake.result()).toBeUndefined();
  });

  const CHART = "import matplotlib.pyplot as plt\nplt.plot([1, 2])\nplt.show()";
  const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==";

  it("pauses the active budget once while pinned libraries load, then resumes what is left", async () => {
    const worker = fake.start(false, CHART);
    await vi.advanceTimersByTimeAsync(1000);
    worker.emit({ kind: "libraries-loading", runId: ID });
    await vi.advanceTimersByTimeAsync(50000);
    expect(worker.terminated).toBe(false);
    worker.emit({ kind: "libraries-loaded", runId: ID });
    // The app keeps its own watchdog, so the frame tells it about the one window.
    expect(fake.sent.filter((item) => item.kind === "libraries-loading" || item.kind === "libraries-loaded").map((item) => [item.kind, item.runId]))
      .toEqual([["libraries-loading", ID], ["libraries-loaded", ID]]);
    await vi.advanceTimersByTimeAsync(3999);
    expect(worker.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(fake.result()).toMatchObject({ timedOut: true, exitCode: 124 });
  });

  it("gives no loading window to a program that imports no library", async () => {
    const plain = fake.start(false, "print(1)");
    plain.emit({ kind: "libraries-loading", runId: ID });
    await vi.advanceTimersByTimeAsync(5000);
    expect(plain.terminated).toBe(true);
    expect(fake.sent.filter((item) => item.kind === "libraries-loading")).toHaveLength(0);
  });

  it("gives no second loading window to a program that imports a library", async () => {
    const charts = fake.start(false, CHART);
    charts.emit({ kind: "libraries-loading", runId: ID });
    charts.emit({ kind: "libraries-loaded", runId: ID });
    charts.emit({ kind: "libraries-loading", runId: ID });
    await vi.advanceTimersByTimeAsync(5000);
    expect(charts.terminated).toBe(true);
    // Only the one accepted window reaches the app.
    expect(fake.sent.filter((item) => item.kind === "libraries-loading")).toHaveLength(1);
  });

  it("bounds the loading window", async () => {
    const worker = fake.start(false, CHART);
    worker.emit({ kind: "libraries-loading", runId: ID });
    await vi.advanceTimersByTimeAsync(MAX_PREPARE_MS);
    expect(fake.result()?.stderr).toMatch(/took too long/);
  });

  it("refuses the loading window after output has started", async () => {
    const late = fake.start(false, CHART);
    late.emit({ kind: "output", chunk: { runId: ID, sequence: 0, stream: "stdout", text: "x" } });
    late.emit({ kind: "libraries-loading", runId: ID });
    expect(fake.sent.filter((item) => item.kind === "libraries-loading")).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(late.terminated).toBe(true);
  });

  it("passes valid PNG charts through and drops a result whose image is not a bounded PNG", () => {
    const worker = fake.start(false, CHART);
    worker.emit({ kind: "result", result: { runId: ID, stdout: "", stderr: "", exitCode: 0, timedOut: false, images: ["PHN2Zz48L3N2Zz4="] } });
    expect(fake.result()).toBeUndefined();
    worker.emit({ kind: "result", result: { runId: ID, stdout: "", stderr: "", exitCode: 0, timedOut: false, images: [PNG] } });
    expect(fake.result()?.images).toEqual([PNG]);
  });
});

describe("chart image validation", () => {
  const header = (width: number, height: number, padding = 0) => {
    const bytes = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
      width >>> 24, (width >>> 16) & 255, (width >>> 8) & 255, width & 255,
      height >>> 24, (height >>> 16) & 255, (height >>> 8) & 255, height & 255, 8, 6, 0, 0, 0, ...new Array(padding).fill(0)];
    return btoa(String.fromCharCode(...bytes.slice(0, bytes.length - (bytes.length % 3))));
  };
  it("accepts a PNG within the pixel limits and refuses anything else", async () => {
    const { validImage, MAX_IMAGE_WIDTH, MAX_IMAGE_HEIGHT, MAX_IMAGE_BYTES } = await import("../runner/src/protocol");
    expect(validImage(header(640, 480, 10))).toBe(true);
    expect(validImage(header(MAX_IMAGE_WIDTH, MAX_IMAGE_HEIGHT, 10))).toBe(true);
    expect(validImage(header(MAX_IMAGE_WIDTH + 1, 10, 10))).toBe(false);
    expect(validImage(header(10, MAX_IMAGE_HEIGHT + 1, 10))).toBe(false);
    expect(validImage(header(0, 10, 10))).toBe(false);
    expect(validImage(btoa("GIF89a" + "x".repeat(60)))).toBe(false);
    expect(validImage(header(10, 10, 10).replace(/.$/, "!"))).toBe(false);
    expect(validImage(header(10, 10, 10) + "A".repeat(Math.ceil(MAX_IMAGE_BYTES / 3) * 4))).toBe(false);
    expect(validImage(42)).toBe(false);
  });
});
