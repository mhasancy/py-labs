import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { ExecuteResponse } from "../runner/src/protocol";

const bridge = vi.hoisted(() => ({ execute: vi.fn(), stop: vi.fn(), prewarm: vi.fn(), prepared: vi.fn(), input: vi.fn(), report: vi.fn() }));
vi.mock("@/lib/python-worker-bridge", () => ({ executeInWorker: bridge.execute, stopPython: bridge.stop, prewarmInWorker: bridge.prewarm, isPythonPrepared: bridge.prepared, submitInputInWorker: bridge.input }));
vi.mock("@/lib/client-error", () => ({ reportClientError: bridge.report }));
let python: typeof import("@/lib/python");
const result = (patch: Partial<ExecuteResponse> = {}): ExecuteResponse => ({ runId: crypto.randomUUID(), stdout: "hello\n", stderr: "", exitCode: 0, timedOut: false, ...patch });
beforeEach(async () => { vi.resetModules(); vi.clearAllMocks(); bridge.prepared.mockReturnValue(false); python = await import("@/lib/python"); });
afterEach(() => vi.restoreAllMocks());

describe("isolated Python client state", () => {
  it("streams practice output and reports execution start before the checks finish", async () => {
    const output = vi.fn(); const started = vi.fn();
    let complete!: (value: ExecuteResponse) => void;
    bridge.execute.mockImplementation((_request, handlers) => {
      handlers.onStarted(); handlers.onOutput("checking\n");
      return new Promise<ExecuteResponse>(resolve => { complete = resolve; });
    });
    const pending = python.gradeExercise("print('checking')", { tests: "assert True", onOutput: output, onStarted: started });
    expect(started).toHaveBeenCalledOnce(); expect(output).toHaveBeenCalledWith("checking\n");
    expect(bridge.execute.mock.calls[0][0].followUp).toBe("assert True");
    complete(result({ stdout: "checking\n" }));
    expect(await pending).toMatchObject({ passed: true, output: "checking\n" });
  });
  it("distinguishes interrupted checks from a failed practice result", async () => {
    bridge.execute.mockResolvedValue(result({ exitCode: 130, cancelled: true, stdout: "before stop\n", stderr: "Execution stopped." }));
    expect(await python.gradeExercise("print(1)", { tests: "assert False" })).toMatchObject({
      passed: false, cancelled: true, output: "before stop\n", errorLine: null,
      message: "Execution stopped. Run the checks again when ready.",
    });
  });
  it("subscribes immediately, registers the editor without execution and forwards output before completion", async () => {
    const state = vi.fn();
    const unsubscribe = python.onRuntimeState(state);
    expect(state).toHaveBeenLastCalledWith("idle");
    const release = vi.fn(); bridge.prewarm.mockReturnValue(release);
    const cleanup = python.prewarmPython();
    expect(cleanup).toBe(release);
    expect(bridge.execute).not.toHaveBeenCalled();
    const output = vi.fn();
    bridge.execute.mockImplementation(async (_request, handlers) => { handlers.onStarted(); handlers.onOutput("hello\n"); return result(); });
    expect(await python.runPython("print('hello')", { onOutput: output })).toMatchObject({ ok: true, output: "hello\n", errorLine: null });
    expect(state.mock.calls.map(([value]) => value)).toEqual(["idle", "loading", "running", "finished"]);
    expect(bridge.stop).not.toHaveBeenCalled();
    expect(bridge.execute.mock.calls[0][0].timeoutMs).toBe(5000);
    expect(output).toHaveBeenCalledWith("hello\n");
    unsubscribe(); cleanup();
    expect(release).toHaveBeenCalledOnce();
    await python.runPython("print('again')");
    expect(state).toHaveBeenCalledTimes(4);
  });
  it("keeps preparation separate from visible execution and avoids startup status for a ready interpreter", async () => {
    const state = vi.fn(); python.onRuntimeState(state);
    const release = vi.fn(); bridge.prewarm.mockReturnValue(release);
    const cleanup = python.prewarmPython();
    expect(bridge.prewarm).toHaveBeenCalledWith();
    expect(python.runtimeState()).toBe("idle");
    bridge.prepared.mockReturnValue(true);
    bridge.execute.mockImplementation(async (_request, handlers) => { handlers.onStarted(); return result(); });
    await python.runPython("print(1)");
    expect(state.mock.calls.map(([value]) => value)).toEqual(["idle", "running", "finished"]);
    python.prewarmPython(); expect(python.runtimeState()).toBe("finished");
    cleanup(); expect(release).toHaveBeenCalledOnce();
  });
  it("waits and resumes within one execution without replaying source or clearing output", async () => {
    const prompt = { runId: crypto.randomUUID(), promptId: crypto.randomUUID(), prompt: "Name?", index: 0 };
    const input = vi.fn(); const output = vi.fn(); const onStarted = vi.fn();
    let finish!: (response: ExecuteResponse) => void;
    let handlers!: { onStarted: () => void; onInput: (input: typeof prompt) => void; onInputResumed: () => void; onOutput: (text: string) => void };
    bridge.execute.mockImplementation((_request, options) => { handlers = options; return new Promise<ExecuteResponse>(resolve => { finish = resolve; }); });
    const pending = python.runPython("name=input('Name?')", { interactive: true, onInput: input, onOutput: output, onStarted });
    handlers.onStarted(); handlers.onStarted(); handlers.onOutput("Name?"); handlers.onInput(prompt);
    expect(python.runtimeState()).toBe("waiting");
    expect(input).toHaveBeenCalledWith(prompt); expect(onStarted).toHaveBeenCalledOnce();
    bridge.input.mockReturnValue(true);
    expect(python.submitPythonInput(prompt, "Ada")).toBe(true);
    expect(bridge.input).toHaveBeenCalledWith(prompt, "Ada");
    expect(bridge.execute).toHaveBeenCalledOnce();
    handlers.onInputResumed(); expect(python.runtimeState()).toBe("running");
    handlers.onOutput("Ada\n");
    finish(result({ stdout: "Name?Ada\n" }));
    expect(await pending).toMatchObject({ ok: true, started: true, output: "Name?Ada\n" });
    expect(python.runtimeState()).toBe("finished");
    expect(output.mock.calls).toEqual([["Name?"], ["Ada\n"]]);
  });
  it("forwards live output once and ignores streamed output from an obsolete run", async () => {
    const output = vi.fn();
    let finish!: (response: ExecuteResponse) => void;
    let stream!: (chunk: string) => void;
    bridge.execute.mockImplementationOnce((_request, handlers) => {
      stream = handlers.onOutput; handlers.onStarted();
      return new Promise<ExecuteResponse>((resolve) => { finish = resolve; });
    }).mockResolvedValueOnce(result({ stdout: "new" }));
    const pending = python.runPython("old", { onOutput: output });
    stream("first\n"); expect(output.mock.calls).toEqual([["first\n"]]);
    await python.runPython("new");
    stream("stale\n");
    finish(result({ stdout: "first\nstale\n" })); await pending;
    expect(output.mock.calls).toEqual([["first\n"]]);
  });
  it("maps stderr location, input capability, cancellation and timeout from only the isolated response", async () => {
    const controller = new AbortController();
    const response = result({ exitCode: 124, timedOut: true, cancelled: true, inputUnavailable: true, stderr: 'File "pyodide.js", line 1\nFile "/lib/python3/runner.py", line 3\nFile "<exec>", line 9\nNameError: missing' });
    bridge.execute.mockResolvedValue(response);
    const run = await python.runPython("bad code", { timeoutMs: 1234, stdin: "42", interactive: true, followUp: "assert True", signal: controller.signal });
    expect(run).toMatchObject({ ok: false, timedOut: true, cancelled: true, errorLine: 9, inputUnavailable: true });
    expect(run.error).toBe('File "your code", line 9\nNameError: missing');
    expect(bridge.execute.mock.calls[0][0]).toMatchObject({ timeoutMs: 1234, stdin: "42", followUp: "assert True" });
    expect(bridge.execute.mock.calls[0][1].signal).toBe(controller.signal);
  });
  it("reports initialization failure without swallowing rejection", async () => {
    bridge.execute.mockImplementation(async (_request, handlers) => { handlers.onInitializationError(); throw new Error("runner unavailable"); });
    await expect(python.runPython("print(1)")).rejects.toThrow("runner unavailable");
    expect(python.runtimeState()).toBe("error");
    expect(bridge.report).toHaveBeenCalledWith("runner_initialization");
  });
  it("keeps an actionable initialization failure in the error state", async () => {
    bridge.execute.mockImplementation(async (_request, handlers) => {
      handlers.onInitializationError(); return result({ exitCode: 1, stderr: "Python runner configuration is missing or invalid." });
    });
    expect(await python.runPython("print(1)")).toMatchObject({ ok: false, error: "Python runner configuration is missing or invalid." });
    expect(python.runtimeState()).toBe("error"); expect(bridge.report).toHaveBeenCalledOnce();
  });
  it("does not let an obsolete run overwrite the state of a newer run", async () => {
    let finishOld!: (value: ExecuteResponse) => void;
    let rejectOld!: (reason: Error) => void;
    const starts: Array<() => void> = [];
    bridge.execute.mockImplementationOnce((_request, handlers) => {
      starts.push(handlers.onStarted);
      return new Promise<ExecuteResponse>((resolve, reject) => { finishOld = resolve; rejectOld = reject; });
    }).mockImplementationOnce(async (_request, handlers) => { handlers.onStarted(); return result(); });
    const old = python.runPython("old");
    await python.runPython("new");
    starts[0]();
    expect(python.runtimeState()).toBe("finished");
    finishOld(result()); await old;
    expect(python.runtimeState()).toBe("finished");
    bridge.execute.mockImplementationOnce(() => new Promise<ExecuteResponse>((_resolve, reject) => { rejectOld = reject; }))
      .mockResolvedValueOnce(result());
    const failedOld = python.runPython("old again");
    const rejection = expect(failedOld).rejects.toThrow("old failed");
    await python.runPython("new again");
    rejectOld(new Error("old failed")); await rejection;
    expect(python.runtimeState()).toBe("finished");
  });
  it("shows a traceback from the learner's own line on, without the runtime's frames or their tails", () => {
    const raw = [
      "Traceback (most recent call last):",
      '  File "/lib/python314.zip/_pyodide/_base.py", line 597, in eval_code_async',
      "    await CodeRunner(",
      "    ...<9 lines>...",
      "    .run_async(globals, locals)",
      '  File "/lib/python314.zip/_pyodide/_base.py", line 411, in run_async',
      "    coroutine = eval(self.code, globals, locals)",
      '  File "<exec>", line 1, in <module>',
      '  File "<exec>", line 2, in <module>',
      "    print(total / 0)",
      "          ~~~~~~^~~",
      "ZeroDivisionError: division by zero",
    ].join("\n");
    const shown = python.cleanTraceback(raw);
    expect(shown).toBe([
      "Traceback (most recent call last):",
      '  File "your code", line 2, in <module>',
      "    print(total / 0)",
      "          ~~~~~~^~~",
      "ZeroDivisionError: division by zero",
    ].join("\n"));
    expect(python.errorLine(shown)).toBe(2);
  });
  it("keeps every frame of the learner's functions, a syntax error and an earlier exception", () => {
    const head = ['  File "/lib/python314.zip/_pyodide/_base.py", line 411, in run_async', "    coroutine = eval(self.code, globals, locals)", '  File "<exec>", line 1, in <module>'];
    const calls = python.cleanTraceback(["Traceback (most recent call last):", ...head, '  File "<exec>", line 5, in <module>', "    half(0)", '  File "<exec>", line 1, in half', "    return 1 / n", "ZeroDivisionError: division by zero"].join("\n"));
    expect(calls).toContain('line 5, in <module>');
    expect(calls).toContain('line 1, in half');
    const syntax = python.cleanTraceback(["Traceback (most recent call last):", ...head, '  File "<exec>", line 3', "    print(", "         ^", "SyntaxError: '(' was never closed"].join("\n"));
    expect(syntax).toContain('File "your code", line 3');
    expect(syntax).not.toContain("line 1");
    const chained = python.cleanTraceback(["Traceback (most recent call last):", '  File "<exec>", line 2, in <module>', "    int('x')", "ValueError: bad", "", "During handling of the above exception, another exception occurred:", "", "Traceback (most recent call last):", ...head, '  File "<exec>", line 4, in <module>', "    1 / 0", "ZeroDivisionError: division by zero"].join("\n"));
    expect(chained).toContain("line 2, in <module>");
    expect(chained).toContain("line 4, in <module>");
    expect(chained).not.toContain("line 1, in <module>");
    expect(python.cleanTraceback("plain text on stderr\n    indented")).toBe("plain text on stderr\n    indented");
  });
  it("selects the innermost learner traceback line", () => {
    expect(python.errorLine('File "<exec>", line 2\nFile "your code", line 7')).toBe(7);
    expect(python.errorLine("no learner traceback")).toBeNull();
  });
});

describe("practice feedback is never server mastery", () => {
  it("rejects blank/comment-only work before spawning the runtime", async () => {
    expect(await python.gradeExercise("  # comment\n", {})).toMatchObject({ passed: false, message: "Write some code first, then run the checks." });
    expect(bridge.execute).not.toHaveBeenCalled();
  });
  it("normalizes platform line endings and reports output mismatches", async () => {
    bridge.execute.mockResolvedValue(result({ stdout: " hello  \r\nworld\r\n" }));
    expect(await python.gradeExercise("print('hello')", { expectedOutput: "hello\nworld" })).toMatchObject({ passed: true });
    bridge.execute.mockResolvedValue(result({ stdout: "" }));
    expect((await python.gradeExercise("x=1", { expectedOutput: "hello" })).message).toContain("nothing");
    bridge.execute.mockResolvedValue(result({ stdout: "other" }));
    expect((await python.gradeExercise("print('other')", { expectedOutput: "hello" })).message).toContain("other");
  });
  it.each([
    ["AssertionError: Try another value", "Try another value", null],
    ["AssertionError:", "One of the checks did not pass yet.", null],
    ['File "<tests>", line 1\nNameError: value is missing', "Check error: NameError: value is missing", null],
    ['File "<tests>", line 1\nunknown issue', "One of the checks encountered an issue. Check variable names and types.", null],
    ['File "<exec>", line 4\nValueError: bad value', "Your code raised an error before the checks could run.", 4],
  ])("translates practice failure %s into learner feedback", async (stderr, message, line) => {
    bridge.execute.mockResolvedValue(result({ exitCode: 1, stderr }));
    expect(await python.gradeExercise("attempt()", { tests: "assert expected" })).toMatchObject({ passed: false, message, errorLine: line });
  });
  it("uses follow-up assertions when present and accepts practice with no output contract", async () => {
    bridge.execute.mockResolvedValue(result());
    expect(await python.gradeExercise("x=1", { tests: "assert x == 1", expectedOutput: "not used" })).toMatchObject({ passed: true });
    expect(bridge.execute.mock.calls[0][0].followUp).toBe("assert x == 1");
    expect(await python.gradeExercise("x=1", {})).toMatchObject({ passed: true });
  });
});
