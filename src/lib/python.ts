/** Browser-only Python. No Pyodide or learner code ever executes in the app origin. */
import { executeInWorker, isPythonPrepared, prewarmInWorker, stopPython, submitInputInWorker } from "./python-worker-bridge";
import type { InputPrompt, WorkspaceFile } from "../../runner/src/protocol";
export type { WorkspaceFile } from "../../runner/src/protocol";
import { reportClientError } from "./client-error";
export { isPythonPrepared, stopPython } from "./python-worker-bridge";
export const PYTHON_VERSION = "3.14";
export type RuntimeState = "idle" | "loading" | "ready" | "running" | "waiting" | "finished" | "stopped" | "error";
let current: RuntimeState = "idle";
let generation = 0;
let activeGeneration: number | undefined;
const listeners = new Set<(state: RuntimeState) => void>();
export function onRuntimeState(listener: (state: RuntimeState) => void): () => void {
  listeners.add(listener);
  try { listener(current); } catch { /* A status observer cannot interrupt execution. */ }
  return () => { listeners.delete(listener); };
}
function setState(state: RuntimeState): void {
  if (current === state) return;
  current = state;
  for (const listener of listeners) { try { listener(state); } catch { /* Continue notifying independent observers. */ } }
}
export function runtimeState(): RuntimeState { return current; }
/** Register an editor lease; preparation begins only after Run. Release on unmount. */
export function prewarmPython(): () => void {
  // Preparation is resource management, not the learner's execution state.
  // A completed result must not flash Starting/Unavailable while replenishing.
  return prewarmInWorker();
}
export function submitPythonInput(input: InputRequest, value: string): boolean {
  return submitInputInWorker(input, value);
}
const RUNTIME_FRAME = /pyodide|\/lib\/python3|CodeRunner|run_async|coroutine = eval/;
/**
 * A traceback as the learner's program caused it. Pyodide's own frames and the one
 * line of ours that starts the program (it is called <exec> too) stand above the
 * learner's frames; each is dropped whole, with the source lines and the
 * `...<9 lines>...` under it.
 */
export function cleanTraceback(raw: string): string {
  const kept: string[] = [];
  let runtime = false; // this traceback began in the runtime, so our starting line follows
  let dropping = false;
  const lines = raw.split("\n");
  lines.forEach((line, index) => {
    if (line.startsWith("Traceback ")) {
      runtime = false;
      dropping = false;
    } else if (/^ {2}File "/.test(line)) {
      if (RUNTIME_FRAME.test(line)) {
        runtime = true;
        dropping = true;
        return;
      }
      const more = lines.slice(index + 1).some((next) => /^ {2}File "/.test(next));
      dropping = runtime && line.includes('"<exec>"') && more;
      if (dropping) runtime = false;
    } else if (!/^ {4}/.test(line)) dropping = false;
    if (dropping || RUNTIME_FRAME.test(line)) return;
    kept.push(line);
  });
  return kept.join("\n").replaceAll("<exec>", "your code").trim();
}
export function errorLine(raw: string): number | null {
  const match = [...raw.matchAll(/File "(?:<exec>|your code)", line (\d+)/g)].at(-1);
  return match ? Number(match[1]) : null;
}
export type InputRequest = InputPrompt;
/** `images` are validated base64 PNG charts from plt.show(); they never affect grading. */
export type RunResult = { ok: boolean; output: string; error: string; errorLine: number | null; inputUnavailable?: boolean; started?: boolean; timedOut?: boolean; cancelled?: boolean; images?: string[];
  /** Workspace Runs only: files the program wrote or changed, files it deleted, and how many changed files did not fit. */
  files?: WorkspaceFile[]; removed?: string[]; filesDropped?: number };
export type RunOptions = {
  stdin?: string;
  interactive?: boolean;
  onOutput?: (chunk: string) => void;
  onInput?: (input: InputRequest) => void;
  onStarted?: () => void;
  followUp?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** The Playground's files: Python sees them in its working folder. */
  files?: WorkspaceFile[];
};
export async function runPython(source: string, options: RunOptions = {}): Promise<RunResult> {
  // A page may have several code cards, but only one learner execution is active.
  const ownGeneration = ++generation;
  activeGeneration = ownGeneration;
  setState(isPythonPrepared() ? "running" : "loading");
  let initializationFailed = false;
  let started = false;
  try {
    const result = await executeInWorker({ code: source, stdin: options.stdin, ...(options.files ? { files: options.files } : {}),
      interactive: options.interactive, followUp: options.followUp, timeoutMs: options.timeoutMs ?? 5000 },
      { signal: options.signal, onOutput: (chunk) => { if (ownGeneration === generation) options.onOutput?.(chunk); },
        onStarted: () => {
          if (started) return;
          started = true;
          if (ownGeneration === generation) { setState("running"); options.onStarted?.(); }
        },
        onInput: (input) => { if (ownGeneration === generation) { setState("waiting"); options.onInput?.(input); } },
        onInputResumed: () => { if (ownGeneration === generation) setState("running"); },
        onInitializationError: () => { initializationFailed = true; reportClientError("runner_initialization"); } });
    if (ownGeneration === generation) setState(initializationFailed ? "error" : result.cancelled ? "stopped" : "finished");
    if (result.exitCode !== 0 && !result.cancelled &&
        /stopped unexpectedly|stopped responding/.test(result.stderr)) {
      // "Run again to reset" must actually reset. A worker that crashed or
      // stopped responding leaves a poisoned coordinator behind; tearing it
      // down here makes the next Run build a fresh frame realm instead of
      // replaying the same failure from reused state.
      stopPython();
    }
    const error = cleanTraceback(result.stderr);
    return { ok: result.exitCode === 0, output: result.stdout, error, errorLine: errorLine(error), inputUnavailable: result.inputUnavailable, started, timedOut: result.timedOut, cancelled: result.cancelled, ...(result.images?.length ? { images: result.images } : {}),
      ...(result.files ? { files: result.files } : {}), ...(result.removed ? { removed: result.removed } : {}), ...(result.filesDropped ? { filesDropped: result.filesDropped } : {}) };
  } catch (error) {
    if (ownGeneration === generation) setState("error");
    throw error;
  } finally {
    if (activeGeneration === ownGeneration) activeGeneration = undefined;
  }
}

export type GradeResult = {
  passed: boolean;
  output: string;
  message: string;
  errorLine: number | null;
  cancelled?: boolean;
  /** The cleaned traceback, only when the learner's own code raised it. */
  error?: string;
  timedOut?: boolean;
  inputUnavailable?: boolean;
  /** Charts the program showed, for display only. */
  images?: string[];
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
  options: { tests?: string; expectedOutput?: string; stdin?: string; signal?: AbortSignal; onOutput?: (chunk: string) => void; onStarted?: () => void },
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
    signal: options.signal,
    onOutput: options.onOutput,
    onStarted: options.onStarted,
  });
  const graded = gradeResult(result, options);
  return result.images?.length && !graded.cancelled ? { ...graded, images: result.images } : graded;
}

function gradeResult(result: RunResult, options: { tests?: string; expectedOutput?: string }): GradeResult {

  if (result.cancelled) return {
    passed: false,
    output: result.output,
    message: "Execution stopped. Run the checks again when ready.",
    errorLine: null,
    cancelled: true,
  };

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
      error: result.error,
      timedOut: result.timedOut,
      inputUnavailable: result.inputUnavailable,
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
