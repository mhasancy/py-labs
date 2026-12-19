import { MAX_RETURNED_BYTES, MAX_RETURNED_FILES, type WorkspaceFile, MAX_IMAGE_BYTES, MAX_IMAGE_HEIGHT, MAX_IMAGE_WIDTH, MAX_IMAGES, MAX_INPUT_REQUESTS, MAX_OUTPUT_BYTES, MAX_PROMPT_BYTES, MAX_STDIN_BYTES, chartStyleSource, needsCharts, needsNumpy, record, validImage, validWorkspacePath, validId, validInputAnswer, validRequest, type ExecuteRequest, type ExecuteResponse, type InputPrompt } from "./protocol";
import { createOutputBuffer } from "./output-buffer";

type Pyodide = {
  runPython: (code: string) => unknown;
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (options: { write: (buffer: Uint8Array) => number }) => void;
  setStderr: (options: { write: (buffer: Uint8Array) => number }) => void;
  setStdin: (options: { stdin: () => Uint8Array | undefined }) => void;
  globals: { set: (key: string, value: unknown) => void };
  FS: {
    mkdirTree: (path: string) => void;
    writeFile: (path: string, data: Uint8Array) => void;
    readFile: (path: string) => Uint8Array;
    readdir: (path: string) => string[];
    stat: (path: string) => { mode: number };
    isDir: (mode: number) => boolean;
    isFile: (mode: number) => boolean;
    chdir: (path: string) => void;
  };
  loadPackage: (names: string, options: { checkIntegrity: boolean; messageCallback: (message: string) => void; errorCallback: (message: string) => void }) => Promise<unknown>;
};
type WorkerRealm = {
  postMessage: (message: unknown) => void;
  addEventListener: (type: "message", callback: (event: MessageEvent<unknown>) => void, options?: { once: boolean }) => void;
};
// No document, cookies, parent Window, filesystem mounts or application credentials are available here.
// The interpreter's own in-memory folder holds only copies of the files a Run hands in.
const realm = globalThis as unknown as WorkerRealm;
const PYODIDE_PATH = "/pyodide/v314.0.5/";
const send = realm.postMessage.bind(realm);
const moduleUrl = `${PYODIDE_PATH}pyodide.mjs`;
const { loadPyodide } = await import(/* webpackIgnore: true */ moduleUrl) as { loadPyodide: (options: { indexURL: string; stdLibURL: string; packageBaseUrl: string }) => Promise<Pyodide> };
// The only packages a program may load come from this origin's pinned,
// hash-checked wheels. Never derive a package name or URL from learner code.
let python: Pyodide;
let interactiveInput = false;
try {
  // The bytes remain the integrity-pinned upstream standard library. A runtime
  // resource URL avoids advertising a ZIP download to browser download managers.
  python = await loadPyodide({ indexURL: PYODIDE_PATH, stdLibURL: `${PYODIDE_PATH}stdlib`, packageBaseUrl: new URL(PYODIDE_PATH, (globalThis as unknown as { location: { href: string } }).location.href).href });
  // Exercise the pinned runtime's actual stack-switching path. A browser name
  // or the existence of a WebAssembly property alone is not a capability test.
  python.globals.set("_pq_probe", () => Promise.resolve("pylabs-input-probe"));
  try {
    interactiveInput = await python.runPythonAsync("from pyodide.ffi import run_sync as _pq_run_sync\n_pq_run_sync(_pq_probe())") === "pylabs-input-probe";
  } catch {
    // Batch stdin remains available in browsers without JSPI.
    interactiveInput = false;
  }
  send({ kind: "ready", interactiveInput });
} catch {
  send({ kind: "startup-error" });
  throw new Error("Python asset initialization failed");
}

let consumed = false;
let waiting: { input: InputPrompt; resolve: (answer: string) => void; reject: (error: Error) => void } | undefined;
let answerBytes = 0;
realm.addEventListener("message", (event) => {
  if (record(event.data) && event.data.kind === "input-ping" && validId(event.data.nonce) && waiting && event.data.runId === waiting.input.runId && event.data.promptId === waiting.input.promptId) {
    send({ kind: "input-pong", runId: waiting.input.runId, promptId: waiting.input.promptId, nonce: event.data.nonce });
    return;
  }
  if (record(event.data) && event.data.kind === "input-answer" && validInputAnswer(event.data.answer)) {
    const answer = event.data.answer;
    if (!waiting || answer.runId !== waiting.input.runId || answer.promptId !== waiting.input.promptId) return;
    const bytes = new TextEncoder().encode(answer.value).byteLength + 1;
    if (answerBytes + bytes > MAX_STDIN_BYTES) {
      const pending = waiting;
      waiting = undefined;
      pending.reject(new Error("The program exceeded the input size limit."));
      return;
    }
    answerBytes += bytes;
    const pending = waiting;
    waiting = undefined;
    send({ kind: "resumed", runId: answer.runId, promptId: answer.promptId });
    pending.resolve(answer.value);
    return;
  }
  if (consumed || !validRequest(event.data)) return;
  consumed = true; // A runtime may receive answers, but never another program.
  void execute(event.data);
});

// Matplotlib draws off-screen (Agg). plt.show() saves each open figure as a
// bounded PNG, base64 encoded, for the final result; nothing else leaves.
// The library's own deprecation warnings are hidden; the learner's are not.
const CHART_SETUP = `import os as _pq_os\n_pq_os.environ["MPLBACKEND"] = "Agg"\n` +
  `import warnings as _pq_warnings, io as _pq_io, base64 as _pq_base64, sys as _pq_sys\n` +
  `import matplotlib as _pq_mpl\n_pq_mpl.use("Agg")\n` +
  `_pq_warnings.filterwarnings("ignore", category=_pq_mpl.MatplotlibDeprecationWarning)\n` +
  `import matplotlib.pyplot as _pq_plt\n` +
  `_pq_images = []\n_pq_dropped = False\n` +
  `def _pq_show(*args, **kwargs):\n` +
  `    global _pq_dropped\n` +
  `    for _pq_num in _pq_plt.get_fignums():\n` +
  `        _pq_fig = _pq_plt.figure(_pq_num)\n` +
  `        _pq_w, _pq_h = _pq_fig.get_size_inches()\n` +
  `        _pq_dpi = min(100, ${MAX_IMAGE_WIDTH - 1} / max(_pq_w, 0.01), ${MAX_IMAGE_HEIGHT - 1} / max(_pq_h, 0.01))\n` +
  `        _pq_buf = _pq_io.BytesIO()\n` +
  `        _pq_fig.savefig(_pq_buf, format="png", dpi=_pq_dpi)\n` +
  `        _pq_plt.close(_pq_fig)\n` +
  `        _pq_data = _pq_buf.getvalue()\n` +
  `        if len(_pq_images) >= ${MAX_IMAGES}:\n` +
  `            if not _pq_dropped: print("Only the first ${MAX_IMAGES} charts are shown.", file=_pq_sys.stderr)\n` +
  `            _pq_dropped = True\n` +
  `        elif len(_pq_data) > ${MAX_IMAGE_BYTES}:\n` +
  `            print("Chart too big to show.", file=_pq_sys.stderr)\n` +
  `        else:\n` +
  `            _pq_images.append(_pq_base64.b64encode(_pq_data).decode("ascii"))\n` +
  `_pq_plt.show = _pq_show\n`;

function collectImages(): string[] {
  try {
    const value = python.runPython("'\\n'.join(_pq_images[:" + MAX_IMAGES + "])");
    return typeof value === "string" && value ? value.split("\n").filter(validImage).slice(0, MAX_IMAGES) : [];
  } catch {
    return [];
  }
}

/** The working folder of a workspace Run: Python's usual home, so os.getcwd() looks like a computer's. */
const WORKSPACE = "/home/pyodide";
const MAX_WALK_ENTRIES = 2000;

/** Every file under the working folder, by relative path. Bounded, and never follows outside it. */
function listWorkspace(): Map<string, string> {
  const found = new Map<string, string>();
  const stack: string[] = [""];
  let seen = 0;
  while (stack.length && seen < MAX_WALK_ENTRIES) {
    const relative = stack.pop()!;
    const absolute = relative ? `${WORKSPACE}/${relative}` : WORKSPACE;
    let names: string[];
    try { names = python.FS.readdir(absolute); } catch { continue; }
    for (const name of names) {
      if (name === "." || name === ".." || name === "__pycache__" || ++seen > MAX_WALK_ENTRIES) continue;
      const path = relative ? `${relative}/${name}` : name;
      try {
        const mode = python.FS.stat(`${WORKSPACE}/${path}`).mode;
        if (python.FS.isDir(mode)) stack.push(path);
        else if (python.FS.isFile(mode)) found.set(path, `${WORKSPACE}/${path}`);
      } catch { /* A vanished entry is simply not reported. */ }
    }
  }
  return found;
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.byteLength !== right.byteLength) return false;
  for (let index = 0; index < left.byteLength; index++) if (left[index] !== right[index]) return false;
  return true;
}

/** Copies the Run's files in and makes their folder the working folder. */
function writeWorkspace(files: WorkspaceFile[]): Map<string, Uint8Array> {
  python.FS.mkdirTree(WORKSPACE);
  const before = new Map<string, Uint8Array>();
  for (const [path, absolute] of listWorkspace()) {
    try { before.set(path, python.FS.readFile(absolute)); } catch { /* unreadable: never reported */ }
  }
  for (const file of files) {
    const slash = file.path.lastIndexOf("/");
    if (slash > 0) python.FS.mkdirTree(`${WORKSPACE}/${file.path.slice(0, slash)}`);
    python.FS.writeFile(`${WORKSPACE}/${file.path}`, file.data);
    before.set(file.path, file.data);
  }
  python.FS.chdir(WORKSPACE);
  return before;
}

/** Files the program created or changed, and the handed-in files it deleted, within the return limits. */
function collectWorkspace(before: Map<string, Uint8Array>, handedIn: WorkspaceFile[]): Pick<ExecuteResponse, "files" | "removed" | "filesDropped"> {
  const now = listWorkspace();
  const files: WorkspaceFile[] = [];
  let bytes = 0;
  let dropped = 0;
  for (const [path, absolute] of [...now].sort(([a], [b]) => a.localeCompare(b))) {
    if (!validWorkspacePath(path)) { dropped++; continue; }
    let data: Uint8Array;
    try { data = python.FS.readFile(absolute); } catch { continue; }
    const old = before.get(path);
    if (old && sameBytes(old, data)) continue;
    if (files.length >= MAX_RETURNED_FILES || bytes + data.byteLength > MAX_RETURNED_BYTES) { dropped++; continue; }
    bytes += data.byteLength;
    // A fresh copy: the result crosses two postMessage hops and must not alias interpreter memory.
    files.push({ path, data: new Uint8Array(data) });
  }
  // A file that became a folder (or the reverse) is reported as removed, never as both.
  const kept = new Set(files.map((file) => file.path));
  const removed = handedIn.map((file) => file.path).filter((path) => !now.has(path) && !kept.has(path));
  const blocked = files.filter((file) => files.some((other) => other !== file && other.path.startsWith(`${file.path}/`)));
  const returned = files.filter((file) => !blocked.includes(file));
  dropped += blocked.length;
  return { ...(returned.length ? { files: returned } : {}), ...(removed.length ? { removed } : {}), ...(dropped ? { filesDropped: Math.min(dropped, 10000) } : {}) };
}

async function execute(request: ExecuteRequest): Promise<void> {
  let used = 0;
  const stdout: string[] = [];
  const stderr: string[] = [];
  const outDecoder = new TextDecoder();
  const errDecoder = new TextDecoder();
  const encoder = new TextEncoder();
  let streamingStdout = true;
  const buffered = createOutputBuffer(request.runId, (chunk) => send({ kind: "output", chunk }));
  const flushOutput = buffered.flush;
  const capture = (stream: "stdout" | "stderr", destination: string[], decoder: TextDecoder) => (buffer: Uint8Array): number => {
    // Leave room for a decoder's final incomplete UTF-8 replacement character.
    const remaining = Math.max(0, MAX_OUTPUT_BYTES - 8 - used);
    const selected = buffer.subarray(0, remaining);
    used += selected.byteLength;
    if (selected.byteLength) {
      const text = decoder.decode(selected, { stream: true });
      destination.push(text);
      if (stream !== "stdout" || streamingStdout) {
        buffered.push(stream, text);
      }
    } else {
      // Cap reached on an earlier write. A chunked burst from one oversized
      // write finishes within milliseconds and stays truncated; only a
      // sustained flood keeps dropping bytes for hundreds of milliseconds.
      // Abort those quickly: their per-line churn spins this callback for the
      // whole active budget while the app main thread re-renders the flood,
      // which freezes the page. The abort throws exactly once — the raised
      // exception's traceback also flows through this callback, and later
      // post-cap writes must drop silently so unwinding cannot recurse.
      const now = performance.now();
      if (now - lastDropAt > 120) {
        dropStreakStart = now;
        dropStreakBytes = 0;
      }
      lastDropAt = now;
      dropStreakBytes += buffer.byteLength;
      if (!floodAborted && now - dropStreakStart > 150 && dropStreakBytes > 24 * 1024) {
        floodAborted = true;
        throw new Error(`The program produced too much output. Output is limited to ${MAX_OUTPUT_BYTES / 1024} KiB per run.`);
      }
    }
    return buffer.byteLength;
  };
  python.setStdout({ write: capture("stdout", stdout, outDecoder) });
  python.setStderr({ write: capture("stderr", stderr, errDecoder) });
  const lines = request.stdin === undefined || request.stdin === "" ? [] : request.stdin.split("\n");
  if (lines.at(-1) === "") lines.pop();
  let cursor = 0;
  const stdinBuffer = encoder.encode(request.stdin ?? "");
  let stdinTaken = false;
  // Pyodide appends newlines to string providers. Return exact UTF-8 bytes so
  // sys.stdin.read() and EOF preserve the supplied buffer, including no final LF.
  python.setStdin({ stdin: () => {
    if (stdinTaken || stdinBuffer.byteLength === 0) return undefined;
    stdinTaken = true;
    return stdinBuffer;
  } });
  let taken = 0;
  let inputUnavailable = false;
  answerBytes = encoder.encode(request.stdin ?? "").byteLength;
  python.globals.set("_pq_request_input", (prompt: unknown) => {
    if (!interactiveInput) {
      inputUnavailable = true;
      throw new Error("Interactive input is not available in this browser. Enter values in the standard input panel, then run again in batch mode.");
    }
    if (waiting || taken >= MAX_INPUT_REQUESTS) throw new Error("The program exceeded the input prompt limit.");
    // An explicitly supplied stdin buffer is consumed once, never replayed.
    if (cursor < lines.length) return Promise.resolve(lines[cursor++]);
    if (!request.interactive) throw new Error("EOFError: EOF when reading a line");
    const text = typeof prompt === "string" ? prompt : "";
    const input: InputPrompt = { runId: request.runId, promptId: crypto.randomUUID(), prompt: new TextDecoder().decode(encoder.encode(text).subarray(0, MAX_PROMPT_BYTES - 4)), index: taken++ };
    return new Promise<string>((resolve, reject) => {
      waiting = { input, resolve, reject };
      // Preserve output-before-prompt ordering even when the final fragment
      // is smaller than the normal streaming batch threshold.
      flushOutput();
      send({ kind: "input", input });
    });
  });
  let exitCode = 0;
  let error = "";
  let output = "";
  // Post-cap drop streak accounting. A single oversized write arrives as a
  // burst of chunked callbacks and may drop a few hundred KiB in milliseconds;
  // that stays truncated silently so output contracts keep exitCode 0. Only a
  // sustained flood — writes continuing past the cap for over 150ms while
  // dropping more than 24 KiB — is aborted.
  let dropStreakBytes = 0;
  let dropStreakStart = 0;
  let lastDropAt = 0;
  let floodAborted = false;
  let charts = false;
  let workspace: Map<string, Uint8Array> | undefined;
  try {
    // Before any learner code: the copies are in place when the program starts.
    if (request.files) workspace = writeWorkspace(request.files);
    charts = needsCharts(request.code) || (request.followUp !== undefined && needsCharts(request.followUp));
    const numpy = charts || needsNumpy(request.code) || (request.followUp !== undefined && needsNumpy(request.followUp));
    if (numpy) {
      // Loading and the first import run in the frame's bounded preparing
      // window, not the learner's active budget. No learner code has run yet.
      send({ kind: "libraries-loading", runId: request.runId });
      // Lock-file sha256 is enforced by checkIntegrity; the Worker serves only the pinned wheels.
      await python.loadPackage(charts ? "matplotlib" : "numpy", { checkIntegrity: true, messageCallback: () => {}, errorCallback: () => {} }).catch(() => {
        send({ kind: "libraries-loaded", runId: request.runId });
        throw new Error(charts ? "Charts could not load. Check your connection, then run again." : "NumPy could not load. Check your connection, then run again.");
      });
      if (charts) {
        python.runPython(CHART_SETUP);
        if (request.chartColors) python.runPython(chartStyleSource(request.chartColors));
      }
      send({ kind: "libraries-loaded", runId: request.runId });
    }
    python.runPython(`import sys\nsys.stdout.reconfigure(line_buffering=True, write_through=True)\nsys.stderr.reconfigure(line_buffering=True, write_through=True)\nimport builtins as _pq_builtins\n` +
      `_pq_real_input = _pq_builtins.input\n` +
      `def _pq_input(prompt='', /):\n` +
      `    text = str(prompt)\n` +
      `    print(text, end='', flush=True)\n` +
      `    value = _pq_run_sync(_pq_request_input(text))\n` +
      `    print(value, flush=True)\n    return value\n` +
      (request.interactive ? `_pq_builtins.input = _pq_input\n` : "") +
      // A workspace Run imports the learner's own modules from the working folder, as `python main.py` would.
      // No __pycache__ appears among the learner's files.
      (request.files ? `sys.dont_write_bytecode = True\nif ${JSON.stringify(WORKSPACE)} not in sys.path: sys.path.insert(0, ${JSON.stringify(WORKSPACE)})\n` : "") +
      `_ns = {"__name__": "__main__"}\n`);
    // The unresolved input Promise suspends this Python stack. Answers arrive
    // through the same Worker's event loop; code before input never runs again.
    await python.runPythonAsync(
      `_pq_builtins.exec(compile(${JSON.stringify(request.code)}, "<exec>", "exec"), _ns)\n` +
      `import sys\nsys.stdout.flush()\nsys.stderr.flush()\n`);
    output = stdout.join("");
    flushOutput();
    if (request.followUp) {
      // Preserve the learner output contract; assertion output is not learner stdout.
      streamingStdout = false;
      // These are browser practice checks, never evidence for certificates or assessment XP.
      python.runPython(`_ns["OUTPUT"] = ${JSON.stringify(output)}\n` +
        `_ns["LINES"] = ${JSON.stringify(output.replace(/\n$/, "").split("\n").filter(Boolean))}\n` +
        `_pq_builtins.exec(compile(${JSON.stringify(request.followUp)}, "<tests>", "exec"), _ns)`);
    }
  } catch (caught) {
    exitCode = 1;
    // The output-flood abort surfaces from the write callback as an opaque
    // OSError traceback; report the real, actionable reason instead.
    error = floodAborted
      ? `The program produced too much output. Output is limited to ${MAX_OUTPUT_BYTES / 1024} KiB per run.`
      : caught instanceof Error ? caught.message : String(caught);
    if (!output) output = stdout.join("");
  }
  if (streamingStdout) {
    const tail = outDecoder.decode();
    if (tail) { output += tail; buffered.push("stdout", tail); }
  }
  const errTail = errDecoder.decode();
  if (errTail) { stderr.push(errTail); buffered.push("stderr", errTail); }
  flushOutput();
  const images = charts ? collectImages() : [];
  let changes: Pick<ExecuteResponse, "files" | "removed" | "filesDropped"> = {};
  if (workspace && request.files) {
    try { changes = collectWorkspace(workspace, request.files); } catch { changes = {}; }
  }
  const bounded = (text: string) => new TextDecoder().decode(encoder.encode(text).subarray(0, MAX_OUTPUT_BYTES - 4));
  send({ kind: "result", result: {
    runId: request.runId, stdout: bounded(output), stderr: bounded(stderr.join("") + error),
    exitCode, timedOut: false, ...(inputUnavailable ? { inputUnavailable: true } : {}), ...(images.length ? { images } : {}), ...changes,
  } satisfies ExecuteResponse });
  waiting = undefined;
}
