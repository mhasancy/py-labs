import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { MAX_CHART_SERIES, MAX_CODE_BYTES, MAX_INPUT_WAIT_MS, MAX_PREPARE_MS,MAX_RUN_LIFETIME_MS, MAX_STDIN_BYTES, MAX_OUTPUT_BYTES, MAX_OUTPUT_CHUNK_BYTES, MAX_OUTPUT_MESSAGES, PREPARED_IDLE_MS, PROTOCOL, REPLENISH_DELAY_MS, STARTUP_TIMEOUT_MS, chartStyleSource, runnerUrl, validInputPrompt, validInputAnswer, validOutputChunk, validRequest, validResponse } from "../runner/src/protocol";
import runner from "../runner/src/worker";

const APP = "https://mahadi.net";
const RUNNER = "https://runner.mahadi.net";
const ID = "a431a24a-8a20-43ee-b5d9-7615b1e6f541";
type Sent = Record<string, unknown>;
let bridge: typeof import("../src/lib/python-worker-bridge");
const releases: Array<() => void> = [];
function warm(observer?: (state: import("../src/lib/python-worker-bridge").PreparationState) => void) {
  const release = bridge.prewarmInWorker(observer);
  releases.push(release);
  return release;
}
function browser() {
  const windowListeners = new Map<string, Set<EventListener>>();
  const documentListeners = new Map<string, Set<EventListener>>();
  const events = (registry: Map<string, Set<EventListener>>) => ({
    addEventListener(name: string, listener: EventListener) {
      const group = registry.get(name) ?? new Set<EventListener>();
      group.add(listener); registry.set(name, group);
    },
    removeEventListener(name: string, listener: EventListener) { registry.get(name)?.delete(listener); },
  });
  const newFrame = () => ({
    title: "", hidden: false, referrerPolicy: "", src: "",
    onload: null as (() => void) | null, onerror: null as (() => void) | null,
    attributes: {} as Record<string, string>, removed: false, sent: [] as Sent[],
    contentWindow: { postMessage: vi.fn<(message: Sent, origin: string) => void>() },
    setAttribute(name: string, value: string) { this.attributes[name] = value; },
    remove() { this.removed = true; },
  });
  const frames: ReturnType<typeof newFrame>[] = [];
  const doc = {
    visibilityState: "visible",
    ...events(documentListeners),
    createElement: () => {
      const frame = newFrame();
      frame.contentWindow.postMessage = vi.fn((message: Sent, origin: string) => { frame.sent.push({ ...message, origin }); });
      frames.push(frame);
      return frame;
    },
    body: { append: (frame: ReturnType<typeof newFrame>) => frame.onload?.() },
  };
  vi.stubGlobal("window", { location: { origin: APP }, ...events(windowListeners) });
  vi.stubGlobal("document", doc);
  const emit = (frame: ReturnType<typeof newFrame>, data: Sent, origin = RUNNER, source: unknown = frame.contentWindow) => {
    for (const listener of windowListeners.get("message") ?? []) listener({ data, origin, source } as MessageEvent<unknown>);
  };
  const send = (frame: ReturnType<typeof newFrame>, kind: string, fields: Sent = {}) => emit(frame, { ...frame.sent[0], kind, ...fields });
  const handshake = (frame = frames.at(-1)!) => { send(frame, "ready"); return frame.sent[0]; };
  const active = (frame = frames.at(-1)!) => frame.sent.filter((message) => message.kind === "execute").at(-1)!;
  const start = (frame = frames.at(-1)!) => { send(frame, "started", { runId: active(frame).runId, interactiveInput: true }); };
  const result = (frame = frames.at(-1)!, fields: Sent = {}) => ({ runId: active(frame).runId, stdout: "", stderr: "", exitCode: 0, timedOut: false, ...fields });
  const finish = (frame = frames.at(-1)!, fields: Sent = {}) => send(frame, "result", { runId: active(frame).runId, result: result(frame, fields) });
  const output = (frame: ReturnType<typeof newFrame>, sequence: number, text: string, stream: "stdout" | "stderr" = "stdout") => send(frame, "output", { runId: active(frame).runId, chunk: { runId: active(frame).runId, sequence, text, stream } });
  const visibility = (state: "visible" | "hidden") => {
    doc.visibilityState = state;
    for (const listener of documentListeners.get("visibilitychange") ?? []) listener(new Event("visibilitychange"));
  };
  const page = (name: "pageshow" | "pagehide") => { for (const listener of windowListeners.get(name) ?? []) listener(new Event(name)); };
  return { newFrame, frames, emit, send, handshake, active, start, result, finish, output, visibility, page, windowListeners, documentListeners };
}
async function prepareAfterRun(fake: ReturnType<typeof browser>) {
  const initial = bridge.executeInWorker({ code: "print('activate')", timeoutMs: 5000 });
  const frame = fake.frames.at(-1)!;
  fake.handshake(frame); fake.start(frame); fake.finish(frame);
  expect((await initial).exitCode).toBe(0);
  await vi.advanceTimersByTimeAsync(REPLENISH_DELAY_MS);
  fake.send(frame, "prepared");
  expect(bridge.isPythonPrepared()).toBe(true);
  return frame;
}

// This fake distinguishes message, visibility and navigation listeners; no DOM, Python,
// or network is simulated as trusted. Browser tests separately execute the real Worker.
describe("Python execution isolation", () => {
  beforeEach(async () => {
    vi.useFakeTimers(); vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_PYTHON_RUNNER_URL", `${RUNNER}/python-runner.html`);
    bridge = await import("../src/lib/python-worker-bridge");
  });
  afterEach(() => { for (const release of releases.splice(0)) release(); bridge.stopPython(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("rejects app-origin, insecure, credential-bearing and malformed runner destinations", () => {
    for (const value of [undefined, `${APP}/python-runner.html`, "http://runner.mahadi.net/python-runner.html", "https://user:password@runner.mahadi.net/python-runner.html", `${RUNNER}/python-runner.html?token=secret`, `${RUNNER}/other.html`]) expect(() => runnerUrl(value, APP)).toThrow();
    expect(runnerUrl("http://127.0.0.1:8788/python-runner.html", "http://127.0.0.1:3000").origin).toBe("http://127.0.0.1:8788");
  });

  it("enforces UTF-8 byte bounds and message schemas", () => {
    const request = { runId: ID, code: "print('hello')", timeoutMs: 5000 };
    expect(validRequest(request)).toBe(true);
    expect(validRequest({ ...request, code: "🐍".repeat(MAX_CODE_BYTES / 3) })).toBe(false);
    expect(validRequest({ ...request, timeoutMs: Infinity })).toBe(false);
    expect(validRequest({ ...request, answers: Array(101).fill("x") })).toBe(false);
    const response = { runId: ID, stdout: "x", stderr: "", exitCode: 0, timedOut: false };
    expect(validResponse(response)).toBe(true);
    expect(validResponse({ ...response, stdout: "x".repeat(MAX_OUTPUT_BYTES + 1) })).toBe(false);
    expect(validResponse({ ...response, needsInput: { prompt: "x", index: -1 } })).toBe(false);
    expect(validResponse({ ...response, exitCode: "0" })).toBe(false);
    const chunk = { runId: ID, sequence: 0, stream: "stdout", text: "🐍" };
    expect(validOutputChunk(chunk)).toBe(true);
    for (const patch of [{ sequence: -1 }, { sequence: MAX_OUTPUT_MESSAGES }, { sequence: 0.5 }, { text: "" }, { stream: "html" }, { text: "🐍".repeat(MAX_OUTPUT_CHUNK_BYTES / 4 + 1) }]) expect(validOutputChunk({ ...chunk, ...patch })).toBe(false);
  });

  it("drops wrong source, origin, protocol, token, session and run identity", async () => {
    const fake = browser();
    const pending = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 });
    const frame = fake.frames[0];
    const init = frame.sent[0];
    expect(init.protocol).toBe(PROTOCOL);
    expect(init).not.toHaveProperty("runId");
    expect(frame.attributes.sandbox).toBe("allow-scripts allow-same-origin");
    expect(frame.referrerPolicy).toBe("no-referrer");
    fake.emit(frame, { ...init, kind: "ready" }, APP);
    fake.emit(frame, { ...init, kind: "ready" }, RUNNER, {});
    for (const patch of [{ token: ID }, { sessionId: ID }, { protocol: "pylabs-python-v1" }]) fake.emit(frame, { ...init, kind: "ready", ...patch });
    expect(frame.sent).toHaveLength(1);
    fake.handshake(frame);
    expect(frame.sent[1].kind).toBe("execute");
    const runId = fake.active().runId;
    const onSettled = vi.fn(); void pending.then(onSettled);
    fake.send(frame, "result", { runId, result: fake.result(frame, { stdout: "premature" }) });
    await Promise.resolve(); expect(onSettled).not.toHaveBeenCalled();
    fake.start();
    for (const patch of [{ token: ID }, { sessionId: ID }, { runId: ID }]) fake.send(frame, "result", { runId, result: fake.result(frame), ...patch });
    fake.send(frame, "result", { runId, result: fake.result(frame, { runId: ID }) });
    await Promise.resolve(); expect(onSettled).not.toHaveBeenCalled();
    fake.finish(frame, { stdout: "1\n" });
    expect(await pending).toEqual(fake.result(frame, { stdout: "1\n" }));
    expect(frame.removed).toBe(false);
    fake.finish(frame, { stdout: "replay" });
    await Promise.resolve(); expect(onSettled).toHaveBeenCalledOnce();
  });

  it("streams ordered bounded chunks before completion and flushes only the unseen tail", async () => {
    const fake = browser(); const onOutput = vi.fn(); const onStderr = vi.fn();
    const pending = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onOutput, onStderr });
    const frame = fake.frames[0]; fake.handshake();
    fake.output(frame, 0, "before start"); expect(onOutput).not.toHaveBeenCalled();
    fake.start();
    fake.output(frame, 1, "out of order");
    fake.send(frame, "output", { runId: fake.active().runId, chunk: { runId: ID, sequence: 0, stream: "stdout", text: "wrong run" } });
    fake.output(frame, 0, "hello\n");
    fake.output(frame, 0, "replayed\n");
    fake.output(frame, 1, "warning\n", "stderr");
    expect(onOutput.mock.calls).toEqual([["hello\n"]]);
    expect(onStderr.mock.calls).toEqual([["warning\n"]]);
    fake.finish(frame, { stdout: "hello\ntail\n", stderr: "warning\nlast\n" });
    expect((await pending).stdout).toBe("hello\ntail\n");
    expect(onOutput.mock.calls).toEqual([["hello\n"], ["tail\n"]]);
    expect(onStderr.mock.calls).toEqual([["warning\n"], ["last\n"]]);
  });

  it("limits cumulative streaming bytes across stdout and stderr without trusting character count", async () => {
    const fake = browser(); const onOutput = vi.fn(); const onStderr = vi.fn();
    const pending = bridge.executeInWorker({ code: "print('large')", timeoutMs: 5000 }, { onOutput, onStderr });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    const text = "🐍".repeat(MAX_OUTPUT_CHUNK_BYTES / 4);
    const count = MAX_OUTPUT_BYTES / MAX_OUTPUT_CHUNK_BYTES;
    for (let i = 0; i < count; i++) fake.output(frame, i, text, i % 2 ? "stderr" : "stdout");
    fake.output(frame, count, "overflow", "stderr");
    expect(onOutput).toHaveBeenCalledTimes(count / 2);
    expect(onStderr).toHaveBeenCalledTimes(count / 2);
    bridge.stopPython(); expect((await pending).cancelled).toBe(true);
  });

  it("bounds streaming message count even for tiny chunks", async () => {
    const fake = browser(); const onOutput = vi.fn();
    const pending = bridge.executeInWorker({ code: "print('many')", timeoutMs: 5000 }, { onOutput });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    for (let i = 0; i <= MAX_OUTPUT_MESSAGES; i++) fake.output(frame, i, "x");
    expect(onOutput).toHaveBeenCalledTimes(MAX_OUTPUT_MESSAGES);
    bridge.stopPython(); await pending;
  });

  it("terminates a nonresponding interpreter and ignores repeated started messages", async () => {
    const fake = browser(); const onStarted = vi.fn();
    const pending = bridge.executeInWorker({ code: "while True: pass", timeoutMs: 5000 }, { onStarted });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    await vi.advanceTimersByTimeAsync(4000); fake.start();
    await vi.advanceTimersByTimeAsync(1251);
    expect(await pending).toMatchObject({ timedOut: true, exitCode: 124 });
    expect(onStarted).toHaveBeenCalledOnce(); expect(frame.removed).toBe(true);
  });

  it("accepts chart colours only as hex design-token values", () => {
    const request = { runId: ID, code: "import matplotlib", timeoutMs: 5000 };
    const colors = { ground: "#0f1f10", ink: "#ffffff", muted: "#adb6ad", grid: "#ffffff24", series: ["#c6f19d", "#8fd3e8"] };
    expect(validRequest({ ...request, chartColors: colors })).toBe(true);
    for (const bad of [
      { ...colors, ink: "white" },
      { ...colors, ground: '#fff")\nimport os#' },
      { ...colors, grid: "#12345" },
      { ...colors, series: [] },
      { ...colors, series: Array(MAX_CHART_SERIES + 1).fill("#ffffff") },
      { ...colors, series: ["#ffffff", 1] },
      { ...colors, extra: "#ffffff" },
      { ground: "#ffffff", ink: "#ffffff", muted: "#ffffff", grid: "#ffffff" },
      "#ffffff",
    ]) expect(validRequest({ ...request, chartColors: bad })).toBe(false);
  });

  it("builds the chart style from the colours alone", () => {
    const colors = { ground: "#ffffff", ink: "#0f1f10", muted: "#4c574c", grid: "#0f1f101f", series: ["#2f6a12", "#0b6178", "#8a5a00"] };
    const source = chartStyleSource(colors);
    for (const key of ["figure.facecolor", "axes.facecolor", "text.color", "axes.labelcolor", "axes.edgecolor", "xtick.color", "ytick.color", "grid.color", "axes.prop_cycle"]) expect(source).toContain(`"${key}"`);
    for (const value of [colors.ground, colors.ink, colors.muted, colors.grid, ...colors.series]) expect(source).toContain(value);
    expect(source).toContain("_pq_mpl.cycler(color=");
  });

  it("sends the page's token colours with a chart Run, and none with plain code", async () => {
    const fake = browser();
    // The CSS build shortens #ffffff to #fff; the bridge sends the long form.
    const tokens: Record<string, string> = { "--code-ground": "#0f1f10", "--foreground": "#fFf", "--muted-foreground": "#adb6ad", "--border": "#fff2", "--primary": "#c6f19d", "--info": "#8fd3e8", "--highlight": "#f2c46d", "--warning": "#ff9f5a", "--danger": "#ffb4a8" };
    Object.assign(document, { documentElement: {} });
    vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: (name: string) => ` ${tokens[name] ?? ""}` }));
    void bridge.executeInWorker({ code: "import matplotlib.pyplot as plt\nplt.show()", timeoutMs: 5000 });
    fake.handshake();
    expect((fake.active().request as Sent).chartColors).toEqual({ ground: "#0f1f10", ink: "#ffffff", muted: "#adb6ad", grid: "#ffffff22", series: ["#c6f19d", "#8fd3e8", "#f2c46d", "#ff9f5a", "#ffb4a8"] });
    bridge.stopPython();
    void bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 });
    fake.handshake();
    expect((fake.active().request as Sent).chartColors).toBeUndefined();
    bridge.stopPython();
    tokens["--primary"] = "oklch(0.5 0.1 120)";
    void bridge.executeInWorker({ code: "import matplotlib", timeoutMs: 5000 });
    fake.handshake();
    expect((fake.active().request as Sent).chartColors).toBeUndefined();
  });

  it("pauses the active limit once while a chart Run loads its pinned libraries, with its own bound", async () => {
    const fake = browser();
    const code = "import matplotlib.pyplot as plt\nplt.show()";
    const pending = bridge.executeInWorker({ code, timeoutMs: 5000 });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    const runId = fake.active(frame).runId;
    await vi.advanceTimersByTimeAsync(1000);
    fake.send(frame, "libraries-loading", { runId });
    await vi.advanceTimersByTimeAsync(20000);
    expect(frame.removed).toBe(false);
    fake.send(frame, "libraries-loaded", { runId });
    // A second window is refused: the remaining budget keeps counting.
    fake.send(frame, "libraries-loading", { runId });
    await vi.advanceTimersByTimeAsync(3900);
    expect(frame.removed).toBe(false);
    fake.finish(frame);
    expect(await pending).toMatchObject({ exitCode: 0, timedOut: false });
  });

  it("ends a chart Run whose libraries never finish loading, and refuses a window for plain code", async () => {
    const fake = browser();
    const pending = bridge.executeInWorker({ code: "import matplotlib.pyplot as plt", timeoutMs: 5000 });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    fake.send(frame, "libraries-loading", { runId: fake.active(frame).runId });
    await vi.advanceTimersByTimeAsync(MAX_PREPARE_MS + 251);
    expect(await pending).toMatchObject({ timedOut: true, exitCode: 124, stderr: expect.stringContaining("Loading Python libraries took too long") });
    const plain = bridge.executeInWorker({ code: "while True: pass", timeoutMs: 5000 });
    const next = fake.frames.at(-1)!; fake.handshake(next); fake.start(next);
    fake.send(next, "libraries-loading", { runId: fake.active(next).runId });
    await vi.advanceTimersByTimeAsync(5251);
    expect(await plain).toMatchObject({ timedOut: true, stderr: "Execution exceeded its active time limit." });
  });

  it("Stop and AbortSignal tear down the realm; the next run gets a fresh identity", async () => {
    const fake = browser(); const controller = new AbortController();
    const first = bridge.executeInWorker({ code: "while True: pass", timeoutMs: 5000 }, { signal: controller.signal });
    const firstSession = fake.frames[0].sent[0].sessionId;
    controller.abort(); expect(await first).toMatchObject({ cancelled: true, exitCode: 130 });
    expect(fake.frames[0].removed).toBe(true);
    const second = bridge.executeInWorker({ code: "print(2)", timeoutMs: 5000 });
    expect(fake.frames[1].sent[0].sessionId).not.toBe(firstSession);
    bridge.stopPython(); expect(await second).toMatchObject({ cancelled: true });
    expect([...fake.windowListeners.values()].every((group) => group.size === 0)).toBe(true);
    expect([...fake.documentListeners.values()].every((group) => group.size === 0)).toBe(true);
  });

  it("a completed card's stale AbortController cannot stop another card's active interpreter", async () => {
    const fake = browser(); warm();
    const previousController = new AbortController();
    const previous = bridge.executeInWorker({ code: "print('graded')", timeoutMs: 5000 }, { signal: previousController.signal });
    const frame = fake.frames[0]; fake.handshake(); fake.start(); fake.finish(frame, { stdout: "graded\n" });
    expect((await previous).stdout).toBe("graded\n");

    // An exercise can still hold this controller while its independent
    // onResult progress save is pending. Another editor may already be running.
    const currentController = new AbortController(); const onOutput = vi.fn();
    const current = bridge.executeInWorker({ code: "print('new card')", timeoutMs: 5000 }, { signal: currentController.signal, onOutput });
    fake.start();
    const settled = vi.fn(); void current.then(settled);
    previousController.abort();
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    expect(frame.removed).toBe(false);
    expect(fake.frames).toHaveLength(1);
    fake.output(frame, 0, "new card\n");
    expect(onOutput).toHaveBeenCalledWith("new card\n");
    currentController.abort();
    expect(await current).toMatchObject({ cancelled: true, exitCode: 130 });
    expect(frame.removed).toBe(true);
  });

  it("does not create a runner for an already-aborted or oversized request", async () => {
    const fake = browser(); warm(); const controller = new AbortController(); controller.abort();
    expect(await bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { signal: controller.signal })).toMatchObject({ cancelled: true });
    await expect(bridge.executeInWorker({ code: "x".repeat(MAX_CODE_BYTES + 1), timeoutMs: 5000 })).rejects.toThrow("exceeds");
    fake.visibility("hidden"); fake.visibility("visible"); fake.page("pageshow");
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    expect(fake.frames).toHaveLength(1); // only the mount-time warm-up; rejected requests add none
  });

  it("returns actionable configuration errors without leaking the configured URL and permits manual retry", async () => {
    const fake = browser(); const onInitializationError = vi.fn();
    // Reuse the exact, reviewed synthetic credential fixture from runnerUrl's
    // rejection test; check query-value redaction separately as well.
    for (const value of ["", "https://user:password@runner.mahadi.net/python-runner.html", `${RUNNER}/python-runner.html?secret=private-value`]) {
      vi.stubEnv("NEXT_PUBLIC_PYTHON_RUNNER_URL", value);
      const failed = await bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onInitializationError });
      expect(failed).toMatchObject({ exitCode: 1, timedOut: false });
      expect(failed.stderr).toContain("NEXT_PUBLIC_PYTHON_RUNNER_URL");
      expect(failed.stderr).not.toContain("password");
      expect(failed.stderr).not.toContain("private-value");
    }
    expect(onInitializationError).toHaveBeenCalledTimes(3); expect(fake.frames).toHaveLength(0);
    vi.stubEnv("NEXT_PUBLIC_PYTHON_RUNNER_URL", `${RUNNER}/python-runner.html`);
    const retry = bridge.executeInWorker({ code: "print(2)", timeoutMs: 5000 });
    fake.handshake(); fake.start(); fake.finish(fake.frames[0], { stdout: "2\n" });
    expect((await retry).stdout).toBe("2\n");
  });

  it("fails closed before iframe creation in an insecure browser context", async () => {
    const fake = browser(); Object.defineProperty(window, "isSecureContext", { value: false });
    const onInitializationError = vi.fn();
    const failed = await bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onInitializationError });
    expect(failed).toMatchObject({ exitCode: 1, timedOut: false });
    expect(failed.stderr).toContain("secure browser context");
    expect(fake.frames).toHaveLength(0); expect(onInitializationError).toHaveBeenCalledOnce();
  });

  it("redacts iframe creation failures and does not automatically retry a failed Run", async () => {
    const fake = browser(); const create = vi.spyOn(document, "createElement").mockImplementation(() => { throw new Error("private-internal-detail"); });
    const observer = vi.fn(); warm(observer);
    expect(observer).toHaveBeenLastCalledWith("error"); // mount-time warm-up failed
    expect(create).toHaveBeenCalledOnce();
    const failed = await bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 });
    expect(failed).toMatchObject({ exitCode: 1 }); expect(failed.stderr).not.toContain("private-internal-detail");
    fake.visibility("hidden"); fake.visibility("visible"); fake.page("pageshow");
    expect(create).toHaveBeenCalledTimes(2); // the deliberate Run retried once; no automatic retry after it
    create.mockRestore();
    const retry = bridge.executeInWorker({ code: "print(2)", timeoutMs: 5000 });
    fake.handshake(); fake.start(); fake.finish(); expect((await retry).exitCode).toBe(0);
  });

  it("closes and suppresses automatic retry after the runtime reports initialization failure", async () => {
    const fake = browser(); warm(); const onInitializationError = vi.fn();
    const pending = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onInitializationError });
    const frame = fake.frames[0]; fake.handshake(); fake.finish(frame, { exitCode: 1, stderr: "assets could not load" });
    expect(await pending).toMatchObject({ exitCode: 1 }); expect(onInitializationError).toHaveBeenCalledOnce();
    expect(frame.removed).toBe(true);
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2); fake.visibility("hidden"); fake.visibility("visible");
    expect(fake.frames).toHaveLength(1);
  });

  it("allows only one pending execution and ignores messages from the superseded realm", async () => {
    const fake = browser();
    const first = bridge.executeInWorker({ code: "first", timeoutMs: 5000 });
    const oldFrame = fake.frames[0]; fake.handshake(); fake.start();
    const second = bridge.executeInWorker({ code: "second", timeoutMs: 5000 });
    expect(await first).toMatchObject({ cancelled: true }); expect(oldFrame.removed).toBe(true);
    fake.finish(oldFrame, { stdout: "obsolete" });
    const frame = fake.frames[1]; fake.handshake(frame); fake.start(frame); fake.finish(frame, { stdout: "current" });
    expect((await second).stdout).toBe("current");
  });

  it("fails closed on startup timeout and initialization error, with no background restart storm", async () => {
    const fake = browser(); const onInitializationError = vi.fn();
    const pending = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onInitializationError });
    await vi.advanceTimersByTimeAsync(STARTUP_TIMEOUT_MS + 1001);
    expect(await pending).toMatchObject({ timedOut: true }); expect(onInitializationError).toHaveBeenCalledOnce();
    warm(); fake.visibility("hidden"); fake.visibility("visible"); fake.page("pageshow");
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    expect(fake.frames).toHaveLength(1);
    const deliberate = bridge.executeInWorker({ code: "print(2)", timeoutMs: 5000 });
    expect(fake.frames).toHaveLength(2);
    fake.handshake(); fake.finish(undefined, { exitCode: 1, stderr: "assets unavailable" });
    expect(await deliberate).toMatchObject({ exitCode: 1 });
  });

  it("warms exactly one runner on mounting and creates no more on revisiting or becoming visible", async () => {
    const fake = browser(); const observer = vi.fn();
    const firstRelease = warm(observer); const secondRelease = warm();
    expect(observer).toHaveBeenLastCalledWith("loading");
    expect(fake.frames).toHaveLength(1);
    expect(bridge.isPythonPrepared()).toBe(false);
    for (let visit = 0; visit < 3; visit++) {
      fake.visibility("hidden"); fake.page("pagehide"); fake.visibility("visible"); fake.page("pageshow");
      await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    }
    expect(fake.frames).toHaveLength(1); // pagehide resets activation; BFCache return does not rewarm
    expect(vi.getTimerCount()).toBe(0);
    firstRelease(); secondRelease();
    warm(); fake.page("pageshow"); await vi.advanceTimersByTimeAsync(STARTUP_TIMEOUT_MS + 1001);
    expect(fake.frames).toHaveLength(2); // a fresh mount warms once, then fails closed on timeout
  });

  it("shares one interpreter across editors and sends no learner data in preparation messages", async () => {
    const fake = browser(); const observer = vi.fn();
    const firstRelease = warm(observer); const secondRelease = warm();
    expect(fake.frames).toHaveLength(1);
    const frame = await prepareAfterRun(fake);
    expect(fake.frames).toHaveLength(1);
    expect(frame.sent.map((message) => message.kind)).toEqual(["init", "execute", "prepare"]);
    for (const message of frame.sent.filter((message) => message.kind !== "execute")) for (const secret of ["code", "request", "stdin", "runId", "user", "cookie"]) expect(message).not.toHaveProperty(secret);
    expect(observer).toHaveBeenLastCalledWith("ready");
    firstRelease(); firstRelease(); expect(frame.removed).toBe(false);
    secondRelease(); expect(frame.removed).toBe(true); expect(bridge.isPythonPrepared()).toBe(false);
  });

  it("uses the prepared container immediately then replenishes once, keeping each execution identity unique", async () => {
    const fake = browser(); warm(); const frame = await prepareAfterRun(fake);
    const first = bridge.executeInWorker({ code: "first", timeoutMs: 5000 });
    const firstRun = fake.active().runId;
    expect(bridge.isPythonPrepared()).toBe(false); expect(fake.frames).toHaveLength(1);
    fake.start(); fake.finish(); await first;
    await vi.advanceTimersByTimeAsync(REPLENISH_DELAY_MS - 1);
    expect(frame.sent.filter((message) => message.kind === "prepare")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(frame.sent.filter((message) => message.kind === "prepare")).toHaveLength(2);
    fake.send(frame, "prepared");
    const second = bridge.executeInWorker({ code: "second", timeoutMs: 5000 });
    expect(fake.active().runId).not.toBe(firstRun); expect(fake.frames).toHaveLength(1);
    fake.send(frame, "result", { runId: firstRun, result: { ...fake.result(), runId: firstRun, stdout: "stale" } });
    fake.start(); fake.finish(frame, { stdout: "second" }); expect((await second).stdout).toBe("second");
  });

  it("expires idle prepared interpreters without continuously restarting them", async () => {
    const fake = browser(); warm(); const frame = await prepareAfterRun(fake);
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS - 1); expect(frame.removed).toBe(false);
    await vi.advanceTimersByTimeAsync(1); expect(frame.removed).toBe(true);
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 3); expect(fake.frames).toHaveLength(1);
  });

  it("does not retry failed post-Run preparation on visibility, pageshow or another mounted editor", async () => {
    const fake = browser(); const observer = vi.fn(); warm(observer);
    const initial = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 });
    fake.handshake(); fake.start(); fake.finish(); await initial;
    await vi.advanceTimersByTimeAsync(REPLENISH_DELAY_MS);
    const frame = fake.frames[0];
    expect(frame.sent.at(-1)?.kind).toBe("prepare");
    fake.send(frame, "unavailable");
    expect(frame.removed).toBe(true); expect(observer).toHaveBeenLastCalledWith("error");
    fake.visibility("hidden"); fake.visibility("visible"); fake.page("pageshow"); warm();
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    expect(fake.frames).toHaveLength(1);
    const retry = bridge.executeInWorker({ code: "print(2)", timeoutMs: 5000 });
    expect(fake.frames).toHaveLength(2);
    fake.handshake(); fake.start(); fake.finish(); expect((await retry).exitCode).toBe(0);
  });

  it("does not prewarm before Run and preserves bounded execution across a brief tab switch", async () => {
    const fake = browser(); fake.visibility("hidden"); warm(); expect(fake.frames).toHaveLength(0);
    fake.visibility("visible"); expect(fake.frames).toHaveLength(0); await prepareAfterRun(fake);
    fake.visibility("hidden"); expect(fake.frames[0].removed).toBe(false);
    fake.visibility("visible"); expect(fake.frames).toHaveLength(1);
    const pending = bridge.executeInWorker({ code: "running", timeoutMs: 5000 });
    fake.start(); fake.visibility("hidden");
    await vi.advanceTimersByTimeAsync(1000); expect(fake.frames[0].removed).toBe(false);
    fake.visibility("visible"); fake.finish(undefined, { stdout: "done" });
    expect(await pending).toMatchObject({ stdout: "done", exitCode: 0 });
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS + 1);
    fake.visibility("hidden"); fake.visibility("visible");
    expect(fake.frames).toHaveLength(1);
  });

  it("resets activation when the last editor unmounts and cancels active execution on pagehide", async () => {
    const fake = browser(); const release = warm();
    const pending = bridge.executeInWorker({ code: "active", timeoutMs: 5000 });
    release(); expect(await pending).toMatchObject({ cancelled: true });
    warm(); fake.page("pageshow"); fake.visibility("hidden"); fake.visibility("visible");
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    expect(fake.frames).toHaveLength(2); // the new mount warmed once, then timed out
    const next = bridge.executeInWorker({ code: "next visit", timeoutMs: 5000 });
    expect(fake.frames).toHaveLength(3); fake.page("pagehide"); expect(fake.frames[2].removed).toBe(true);
    expect(await next).toMatchObject({ cancelled: true });
    fake.page("pageshow"); fake.visibility("hidden"); fake.visibility("visible");
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    expect(fake.frames).toHaveLength(3);
    const resumed = bridge.executeInWorker({ code: "explicit Run after return", timeoutMs: 5000 });
    expect(fake.frames).toHaveLength(4);
    fake.handshake(); fake.start(); fake.finish(); expect((await resumed).exitCode).toBe(0);
  });

  it("never replenishes an execution without a mounted editor lease", async () => {
    const fake = browser();
    const pending = bridge.executeInWorker({ code: "one shot", timeoutMs: 5000 });
    fake.handshake(); fake.start(); fake.finish(); await pending;
    await vi.advanceTimersByTimeAsync(REPLENISH_DELAY_MS + 1);
    expect(fake.frames[0].sent.filter((message) => message.kind === "prepare")).toHaveLength(0);
    warm(); fake.page("pageshow"); // mounting an editor now warms the still-open runner once
    await vi.advanceTimersByTimeAsync(REPLENISH_DELAY_MS + 1);
    expect(fake.frames[0].sent.filter((message) => message.kind === "prepare")).toHaveLength(1);
  });

  it("contains failing UI callbacks and still enforces execution deadlines", async () => {
    const fake = browser(); warm(() => { throw new Error("observer bug"); }); await prepareAfterRun(fake);
    const pending = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onStarted() { throw new Error("start UI"); }, onOutput() { throw new Error("output UI"); } });
    fake.start(); fake.output(fake.frames[0], 0, "1\n");
    await vi.advanceTimersByTimeAsync(5251); expect(await pending).toMatchObject({ timedOut: true });
  });

  it("does not recreate timers after an idle observer stops the completed realm", async () => {
    const fake = browser(); warm((state) => { if (state === "idle") bridge.stopPython(); });
    const pending = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 });
    fake.handshake(); fake.start(); fake.finish(); await pending;
    expect(fake.frames[0].removed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(PREPARED_IDLE_MS * 2);
    expect(fake.frames).toHaveLength(1);
  });

  it("preserves a new run started by the previous output callback", async () => {
    const fake = browser();
    let second: Promise<import("../runner/src/protocol").ExecuteResponse> | undefined;
    const first = bridge.executeInWorker({ code: "print(1)", timeoutMs: 5000 }, { onOutput: () => { second = bridge.executeInWorker({ code: "print(2)", timeoutMs: 5000 }); } });
    fake.handshake(); fake.start(); fake.finish(undefined, { stdout: "1\n" }); await first;
    expect(second).toBeDefined();
    fake.start(); await vi.advanceTimersByTimeAsync(REPLENISH_DELAY_MS + 1);
    expect(fake.frames[0].sent.filter((message) => message.kind === "prepare")).toHaveLength(0);
    fake.finish(undefined, { stdout: "2\n" }); expect((await second)?.stdout).toBe("2\n");
  });

  it("keeps one run alive for multiple input prompts and rejects stale, duplicate and malformed answers", async () => {
    const fake = browser(); warm(); const onInput = vi.fn(); const onInputResumed = vi.fn();
    const run = bridge.executeInWorker({ code: "a=input(); b=input(); print(a,b)", interactive: true, timeoutMs: 5000 }, { onInput, onInputResumed });
    const settled = vi.fn(); void run.then(settled);
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    const first = { runId: String(fake.active().runId), promptId: crypto.randomUUID(), prompt: "A?", index: 0 };
    fake.send(frame, "input", { runId: first.runId, input: { ...first, index: 1 } });
    expect(onInput).not.toHaveBeenCalled();
    fake.send(frame, "input", { runId: first.runId, input: first });
    expect(onInput).toHaveBeenCalledOnce(); expect(onInput).toHaveBeenLastCalledWith(first);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(settled).not.toHaveBeenCalled(); expect(frame.removed).toBe(false);
    expect(bridge.submitInputInWorker({ ...first, runId: ID }, "wrong")).toBe(false);
    expect(bridge.submitInputInWorker(first, "bad\nline")).toBe(false);
    expect(bridge.submitInputInWorker(first, "a".repeat(MAX_STDIN_BYTES))).toBe(false);
    expect(bridge.submitInputInWorker(first, "Ada")).toBe(true);
    expect(bridge.submitInputInWorker(first, "duplicate")).toBe(false);
    fake.send(frame, "resumed", { runId: first.runId, promptId: ID });
    expect(onInputResumed).not.toHaveBeenCalled();
    fake.send(frame, "resumed", { runId: first.runId, promptId: first.promptId });
    fake.send(frame, "resumed", { runId: first.runId, promptId: first.promptId });
    expect(onInputResumed).toHaveBeenCalledOnce();
    const second = { ...first, promptId: crypto.randomUUID(), prompt: "B?", index: 1 };
    fake.send(frame, "input", { runId: second.runId, input: second });
    expect(bridge.submitInputInWorker(first, "old answer")).toBe(false);
    expect(bridge.submitInputInWorker(second, "Grace")).toBe(true);
    fake.send(frame, "resumed", { runId: second.runId, promptId: second.promptId });
    fake.finish(frame, { stdout: "Ada Grace\n" });
    expect(await run).toMatchObject({ stdout: "Ada Grace\n", exitCode: 0 });
    expect(frame.sent.filter(message => message.kind === "execute")).toHaveLength(1);
    expect(frame.sent.filter(message => message.kind === "input-answer")).toHaveLength(2);
    expect(onInput).toHaveBeenCalledTimes(2); expect(settled).toHaveBeenCalledOnce();
  });

  it("retains a cumulative active budget across input waits instead of granting a fresh budget per answer", async () => {
    const fake = browser(); const pending = bridge.executeInWorker({ code: "input()", interactive: true, timeoutMs: 5000 });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    await vi.advanceTimersByTimeAsync(4000);
    const input = { runId: String(fake.active().runId), promptId: crypto.randomUUID(), prompt: "Name?", index: 0 };
    fake.send(frame, "input", { runId: input.runId, input });
    await vi.advanceTimersByTimeAsync(50_000);
    expect(bridge.submitInputInWorker(input, "Ada")).toBe(true);
    fake.send(frame, "resumed", { runId: input.runId, promptId: input.promptId });
    await vi.advanceTimersByTimeAsync(1251);
    expect(await pending).toMatchObject({ exitCode: 124, timedOut: true });
    expect(frame.removed).toBe(true);
  });

  it("bounds input waiting and still lets Stop terminate the suspended run", async () => {
    const fake = browser();
    const start = () => {
      const pending = bridge.executeInWorker({ code: "input()", interactive: true, timeoutMs: 5000 });
      const frame = fake.frames.at(-1)!; fake.handshake(frame); fake.start(frame);
      const input = { runId: String(fake.active(frame).runId), promptId: crypto.randomUUID(), prompt: "Name?", index: 0 };
      fake.send(frame, "input", { runId: input.runId, input });
      return { pending, frame, input };
    };
    const first = start(); await vi.advanceTimersByTimeAsync(MAX_INPUT_WAIT_MS + 251);
    expect(await first.pending).toMatchObject({ exitCode: 124, timedOut: true });
    const second = start(); bridge.stopPython();
    expect(await second.pending).toMatchObject({ exitCode: 130, cancelled: true });
    expect(bridge.submitInputInWorker(second.input, "late")).toBe(false);
    expect(second.frame.removed).toBe(true); expect(vi.getTimerCount()).toBe(0);
  });

  it("never extends the absolute deadline through repeated valid input events", async () => {
    const fake = browser(); const pending = bridge.executeInWorker({ code: "while True: input()", interactive: true, timeoutMs: 5000 });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    for (let index = 0; index < 3; index++) {
      const input = { runId: String(fake.active().runId), promptId: crypto.randomUUID(), prompt: "Next?", index };
      fake.send(frame, "input", { runId: input.runId, input });
      await vi.advanceTimersByTimeAsync(100_000);
      if (index < 2) {
        expect(bridge.submitInputInWorker(input, "x")).toBe(true);
        fake.send(frame, "resumed", { runId: input.runId, promptId: input.promptId });
      }
    }
    await vi.advanceTimersByTimeAsync(MAX_RUN_LIFETIME_MS - 300_000 + 251);
    expect(await pending).toMatchObject({ exitCode: 124, stderr: expect.stringContaining("total session") });
  });

  it("bounds total input bytes including line separators and rejects legacy replay protocol shapes", async () => {
    expect(validInputPrompt({ runId: ID, promptId: ID, prompt: "?", index: 100 })).toBe(false);
    for (const value of ["x\ny", "x\ry", "x\0y", "🐍".repeat(MAX_STDIN_BYTES / 4 + 1)]) expect(validInputAnswer({ runId: ID, promptId: ID, value })).toBe(false);
    expect(validRequest({ runId: ID, code: "input()", timeoutMs: 5000, answers: [] })).toBe(false);
    expect(validResponse({ runId: ID, stdout: "", stderr: "", exitCode: 1, timedOut: false, needsInput: { prompt: "?", index: 0 } })).toBe(false);
    const fake = browser(); const pending = bridge.executeInWorker({ code: "input(); input()", interactive: true, timeoutMs: 5000 });
    const frame = fake.frames[0]; fake.handshake(); fake.start();
    const input = { runId: String(fake.active().runId), promptId: crypto.randomUUID(), prompt: "?", index: 0 };
    fake.send(frame, "input", { runId: input.runId, input });
    expect(bridge.submitInputInWorker(input, "a".repeat(MAX_STDIN_BYTES - 1))).toBe(true);
    fake.send(frame, "resumed", { runId: input.runId, promptId: input.promptId });
    const second = { ...input, promptId: crypto.randomUUID(), index: 1 };
    fake.send(frame, "input", { runId: second.runId, input: second });
    expect(bridge.submitInputInWorker(second, "")).toBe(false);
    bridge.stopPython(); await pending;
  });

  it("serves a runner with no app-origin network access, nested workers, arbitrary paths or query channels", async () => {
    const assets = { fetch: vi.fn(async () => new Response("source", { headers: { "Content-Type": "text/javascript" } })) };
    const env = { ASSETS: assets, RUNNER_ALLOWED_ORIGINS: APP };
    const response = await runner.fetch(new Request(`${RUNNER}/runtime.mjs`), env);
    const csp = response.headers.get("Content-Security-Policy")!;
    expect(csp).toContain(`connect-src ${RUNNER}/pyodide/v314.0.5/`);
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("worker-src 'none'"); expect(csp).toContain(`frame-ancestors ${APP}`);
    expect(csp).not.toContain("'unsafe-eval'");
    const outputModule = await runner.fetch(new Request(`${RUNNER}/output-buffer.mjs`), env);
    expect(outputModule.status).toBe(200);
    expect(outputModule.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(outputModule.headers.get("Cache-Control")).toBe("no-store");
    for (const path of ["/api/me", "/runtime.mjs?code=secret", "/pyodide/v314.0.5/unknown.whl"]) expect((await runner.fetch(new Request(RUNNER + path), env)).status).toBeGreaterThanOrEqual(400);
    const html = await runner.fetch(new Request(`${RUNNER}/python-runner.html`), env);
    expect(await html.text()).toContain('src="/frame.mjs"');
    expect((await runner.fetch(new Request(`${RUNNER}/python-runner.html`), { ...env, RUNNER_ALLOWED_ORIGINS: RUNNER })).status).toBe(503);
  });

  it("builds the interpreter Worker as one file, so worker-src 'none' does not refuse its imports in Firefox or WebKit", async () => {
    const { readFile } = await import("node:fs/promises");
    const built = await readFile(new URL("../runner/public/runtime.mjs", import.meta.url), "utf8");
    // Static imports in a module Worker are fetched as worker scripts; only Pyodide's dynamic import() may remain.
    expect(built).not.toMatch(/^\s*import\s[^(]/m);
    expect(built).not.toMatch(/^\s*export\s/m);
    expect(built).toContain("createOutputBuffer");
    expect(built).toContain("validRequest");
  });
});
