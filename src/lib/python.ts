/**
 * Thin wrapper around Pyodide: real CPython compiled to WebAssembly, running in
 * the browser tab. The interpreter is downloaded once and reused.
 */

/**
 * Pyodide switched to a version scheme that tracks the interpreter it ships:
 * v314.x means CPython 3.14. This pin is the current stable Python.
 */
const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.5/full/";
export const PYTHON_VERSION = "3.14";

type PyodideModule = {
  runPython: (code: string, options?: { globals?: unknown }) => unknown;
  setStdout: (options: { batched: (text: string) => void }) => void;
  setStderr: (options: { batched: (text: string) => void }) => void;
  setStdin: (options: { stdin: () => string }) => void;
  globals: {
    get: (name: string) => unknown;
    set: (name: string, value: unknown) => void;
    delete: (name: string) => void;
  };
  toPy: (value: unknown) => unknown;
};

declare global {
  interface Window {
    loadPyodide?: (options: { indexURL: string }) => Promise<PyodideModule>;
  }
}

export type RuntimeState = "idle" | "loading" | "ready" | "running" | "error";

let pyodide: PyodideModule | null = null;
let loader: Promise<PyodideModule> | null = null;
const listeners = new Set<(state: RuntimeState) => void>();
let current: RuntimeState = "idle";

export function onRuntimeState(
  listener: (state: RuntimeState) => void,
): () => void {
  listeners.add(listener);
  listener(current);
  return () => listeners.delete(listener);
}

function setState(state: RuntimeState) {
  current = state;
  for (const listener of listeners) listener(state);
}

export function runtimeState(): RuntimeState {
  return current;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${src}"]`,
    );
    if (existing) {
      if (existing.dataset.loaded === "1") resolve();
      else {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () =>
          reject(new Error("Script failed to load")),
        );
      }
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.addEventListener("load", () => {
      script.dataset.loaded = "1";
      resolve();
    });
    script.addEventListener("error", () =>
      reject(new Error("Script failed to load")),
    );
    document.head.append(script);
  });
}

export async function getPython(): Promise<PyodideModule> {
  if (pyodide) return pyodide;
  if (loader) return loader;

  setState("loading");
  loader = (async () => {
    await loadScript(`${PYODIDE_URL}pyodide.js`);
    if (!window.loadPyodide) throw new Error("Pyodide failed to load");
    const instance = await window.loadPyodide({ indexURL: PYODIDE_URL });
    pyodide = instance;
    setState("ready");
    return instance;
  })();

  try {
    return await loader;
  } catch (error) {
    loader = null;
    setState("error");
    throw error;
  }
}

/** Warms the interpreter up in the background so the first Run feels instant. */
export function prewarmPython(): void {
  if (pyodide || loader) return;
  const start = () => {
    getPython().catch(() => setState("idle"));
  };
  const idle = (
    window as unknown as { requestIdleCallback?: (cb: () => void) => void }
  ).requestIdleCallback;
  if (idle) idle(start);
  else window.setTimeout(start, 1200);
}

export function cleanTraceback(raw: string): string {
  const lines = raw.split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    if (
      line.includes("pyodide") ||
      line.includes("/lib/python3") ||
      line.includes("_pq_trace_guard")
    )
      continue;
    if (line.trim().startsWith('File "<exec>"')) {
      kept.push(line.replace('File "<exec>"', 'File "your code"'));
      continue;
    }
    kept.push(line);
  }
  return kept
    .join("\n")
    .replace(/<exec>/g, "your code")
    .replace(/_PqInfiniteLoopError:/g, "TimeoutError:")
    .trim();
}

/** Pulls the first line number reported inside the learner's own code. */
export function errorLine(raw: string): number | null {
  const matches = [...raw.matchAll(/File "(?:<exec>|your code)", line (\d+)/g)];
  const last = matches.at(-1);
  return last ? Number(last[1]) : null;
}

export type RunResult = {
  ok: boolean;
  output: string;
  error: string;
  errorLine: number | null;
  /**
   * Present when an interactive run stopped at an `input()` with no answer
   * left. Push the learner's reply onto `answers` and run the same source
   * again to carry on from the same place.
   */
  needsInput?: InputRequest;
};

/**
 * Python injected before every run so `input()` talks to the page instead of a
 * pre-filled buffer.
 *
 * Pyodide's stdin hook is synchronous and a prompt in the DOM is not: the
 * answer only exists after the browser has painted and the learner has typed.
 * Blocking a synchronous call on that needs SharedArrayBuffer and
 * Atomics.wait on a worker, which needs cross-origin isolation, which would
 * re-break both the embedded playground and the CDN the interpreter is served
 * from.
 *
 * So the run gives up rather than blocks. `input()` takes the next answer the
 * learner has already given; when there are none left it raises, the caller
 * reports the prompt it stopped on, and the program is replayed from the top
 * once that answer arrives. One replay per prompt is cheap because the
 * interpreter stays warm, and the transcript matches a terminal session
 * because the prompt and the answer are echoed on the way through.
 */
const INPUT_SHIM = [
  "import builtins as _pq_builtins",
  // Captured once. Re-running the shim must not capture the shim itself, or
  // the stdin fallback becomes infinite recursion on the second run.
  "if not hasattr(_pq_builtins, '_pq_real_input'):",
  "    _pq_builtins._pq_real_input = _pq_builtins.input",
  "class _PqNeedsInput(Exception):",
  "    pass",
  "def _pq_input(prompt='', /):",
  "    text = '' if prompt is None else str(prompt)",
  "    value = _pq_take_input(text)",
  // False means the caller passed a stdin buffer instead of a prompt handler,
  // which is how lesson exercises and their graders still run.
  "    if value is False:",
  "        return _pq_builtins._pq_real_input(text)",
  "    if value is None:",
  "        raise _PqNeedsInput(text)",
  "    print(text + str(value))",
  "    return str(value)",
  "_pq_builtins.input = _pq_input",
].join("\n");

/** Where a run stopped because it asked for something nobody had typed yet. */
export type InputRequest = {
  /** The prompt string the program passed to `input()`, possibly empty. */
  prompt: string;
  /** How many answers had already been consumed when it asked. */
  index: number;
};

export type RunOptions = {
  stdin?: string;
  /**
   * Answers to earlier `input()` calls, oldest first. A run consumes them
   * in order; running out is what produces `needsInput`.
   */
  answers?: string[];
  /** Set to make an exhausted `input()` stop the run instead of reading "". */
  interactive?: boolean;
  onOutput?: (chunk: string) => void;
  /** Extra Python evaluated after the main source in the same namespace. */
  followUp?: string;
  /** Values injected as globals before running. */
  inject?: Record<string, unknown>;
};

let activeWorker: Worker | null = null;

function getExecutionWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined") return null;
  if (!activeWorker) {
    try {
      activeWorker = new Worker("/pyodide-worker.js");
      activeWorker.postMessage({ type: "init" });
    } catch {
      activeWorker = null;
    }
  }
  return activeWorker;
}

export function terminateExecutionWorker(): void {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
}

export async function runPython(
  source: string,
  options: RunOptions = {},
): Promise<RunResult> {
  const worker = getExecutionWorker();
  if (worker) {
    setState("running");
    const runId = Math.random().toString(36).slice(2);
    return new Promise<RunResult>((resolve) => {
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (timeoutId) clearTimeout(timeoutId);
        worker.removeEventListener("message", onMessage);
      };

      const onMessage = (event: MessageEvent) => {
        const msg = event.data;
        if (!msg || msg.id !== runId) return;

        if (msg.type === "output") {
          options.onOutput?.(msg.text);
        } else if (msg.type === "result") {
          cleanup();
          setState("ready");
          resolve({
            ok: msg.ok,
            output: msg.output,
            error: msg.error,
            errorLine: msg.errorLine,
            needsInput: msg.needsInput,
          });
        }
      };

      worker.addEventListener("message", onMessage);

      // 6.0s hard watchdog termination
      timeoutId = setTimeout(() => {
        cleanup();
        terminateExecutionWorker();
        setState("ready");
        resolve({
          ok: false,
          output: "",
          error: "Execution timed out (6.0s limit). Worker was terminated to protect browser responsiveness.",
          errorLine: null,
        });
      }, 6000);

      worker.postMessage({
        type: "run",
        id: runId,
        source,
        stdin: options.stdin,
        answers: options.answers,
        inject: options.inject,
        followUp: options.followUp,
      });
    });
  }

  const python = await getPython();
  setState("running");

  const chunks: string[] = [];
  let totalOutputBytes = 0;
  const MAX_OUTPUT_BYTES = 120 * 1024;
  let outputCapped = false;

  const write = (text: string) => {
    if (outputCapped) return;
    if (totalOutputBytes + text.length > MAX_OUTPUT_BYTES) {
      outputCapped = true;
      const overflowMsg =
        "\n[Output limit reached (120KB). Output truncated.]\n";
      chunks.push(overflowMsg);
      options.onOutput?.(overflowMsg);
      return;
    }
    totalOutputBytes += text.length;
    chunks.push(text);
    options.onOutput?.(text);
  };

  python.setStdout({ batched: (text) => write(`${text}\n`) });
  python.setStderr({ batched: (text) => write(`${text}\n`) });

  const lines = (options.stdin ?? "").split("\n");
  let cursor = 0;
  python.setStdin({
    stdin: () => (cursor < lines.length ? lines[cursor++] : ""),
  });

  // The shim reads through this. Returning undefined means "nobody has typed
  // that one yet", which the Python side turns into _PqNeedsInput. The prompt
  // is handed back through JS rather than parsed out of the traceback so that
  // a prompt containing a newline or a colon still arrives intact.
  const answers = options.answers ?? [];
  let taken = 0;
  let pending: InputRequest | null = null;
  python.globals.set("_pq_take_input", (prompt: string) => {
    if (taken < answers.length) return answers[taken++];
    if (!options.interactive) return false;
    pending = { prompt: typeof prompt === "string" ? prompt : "", index: taken };
    return undefined;
  });

  const escape = (code: string) => JSON.stringify(code);

  try {
    const injected = Object.entries(options.inject ?? {})
      .map(([key, value]) => `${key} = ${JSON.stringify(value)}\n`)
      .join("");

    python.runPython(
      `import builtins, sys as _pq_sys, time as _pq_time\n` +
        `${INPUT_SHIM}\n` +
        `${injected}_ns = {"__name__": "__main__"}\n` +
        `class _PqInfiniteLoopError(RuntimeError):\n` +
        `    pass\n` +
        `_pq_start_t = _pq_time.time()\n` +
        `_pq_steps = 0\n` +
        `_pq_max_secs = 5.0\n` +
        `def _pq_trace_guard(frame, event, arg):\n` +
        `    global _pq_steps\n` +
        `    _pq_steps += 1\n` +
        `    if _pq_steps % 400 == 0:\n` +
        `        if _pq_time.time() - _pq_start_t > _pq_max_secs:\n` +
        `            raise _PqInfiniteLoopError("Execution timed out (5.0s limit). If your program has a loop (e.g. 'while True:'), make sure it has a break condition or terminates.")\n` +
        `    return _pq_trace_guard\n` +
        `_pq_sys.settrace(_pq_trace_guard)\n` +
        `try:\n` +
        `    builtins.exec(compile(${escape(source)}, "<exec>", "exec"), _ns)\n` +
        `finally:\n` +
        `    _pq_sys.settrace(None)\n`,
    );

    const output = chunks.join("");

    if (options.followUp) {
      python.runPython(
        `_ns["OUTPUT"] = ${JSON.stringify(output)}\n` +
          `_ns["LINES"] = ${JSON.stringify(
            output
              .replace(/\n$/, "")
              .split("\n")
              .filter((line) => line !== ""),
          )}\n` +
          `builtins.exec(compile(${escape(options.followUp)}, "<tests>", "exec"), _ns)\n`,
      );
    }

    setState("ready");
    return { ok: true, output, error: "", errorLine: null };
  } catch (error) {
    setState("ready");
    const raw = error instanceof Error ? error.message : String(error);

    // Not a failure: the program is waiting on the learner. Report the prompt
    // and swallow the traceback, which is an implementation detail of how the
    // run was stopped and would only be noise in the output pane.
    if (pending && raw.includes("_PqNeedsInput")) {
      return {
        ok: false,
        output: chunks.join(""),
        error: "",
        errorLine: null,
        needsInput: pending,
      };
    }

    return {
      ok: false,
      output: chunks.join(""),
      error: cleanTraceback(raw),
      errorLine: errorLine(raw),
    };
  } finally {
    python.globals.delete("_pq_take_input");
  }
}

export type GradeResult = {
  passed: boolean;
  output: string;
  message: string;
  errorLine: number | null;
};

/**
 * Runs the learner's code, then the exercise's assertions in the same namespace
 * with OUTPUT (captured stdout) and LINES (non-empty lines) available.
 */
function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n")
    .trim();
}

export async function gradeExercise(
  code: string,
  options: { tests?: string; expectedOutput?: string; stdin?: string },
): Promise<GradeResult> {
  if (!code.replace(/#.*$/gm, "").trim()) {
    return {
      passed: false,
      output: "",
      message: "Write some code first, then run the checks.",
      errorLine: null,
    };
  }

  const result = await runPython(code, {
    stdin: options.stdin,
    followUp: options.tests,
  });

  if (!result.ok) {
    const assertion = /AssertionError:\s*(.*)$/m.exec(result.error);
    if (assertion) {
      return {
        passed: false,
        output: result.output,
        message: assertion[1] || "One of the checks did not pass yet.",
        errorLine: null,
      };
    }
    const isTestError =
      result.error.includes("<tests>") || result.error.includes('File "<tests>"');
    if (isTestError) {
      const errMatch = /(?:[A-Za-z_]+Error|Exception):\s*(.*)$/m.exec(result.error);
      return {
        passed: false,
        output: result.output,
        message: errMatch
          ? `Check error: ${errMatch[0]}`
          : "One of the checks encountered an issue. Check variable names and types.",
        errorLine: null,
      };
    }
    return {
      passed: false,
      output: result.output,
      message: "Your code raised an error before the checks could run.",
      errorLine: result.errorLine,
    };
  }

  if (!options.tests && options.expectedOutput !== undefined) {
    const got = normalizeOutput(result.output);
    const want = normalizeOutput(options.expectedOutput);
    if (got !== want) {
      return {
        passed: false,
        output: result.output,
        message: `Expected the output to be “${want}”, but it printed “${got || "nothing"}”.`,
        errorLine: null,
      };
    }
  }

  return {
    passed: true,
    output: result.output,
    message: "All checks passed! Nicely done.",
    errorLine: null,
  };
}
