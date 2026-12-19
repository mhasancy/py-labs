// Built by runner/script/build.mjs from protocol.ts, output-buffer.ts and runtime.ts.
/** Shared, dependency-free protocol. All content coming back from Python is untrusted. */
const PROTOCOL = "pylabs-python-v3";
const MAX_CODE_BYTES = 64 * 1024;
const MAX_STDIN_BYTES = 16 * 1024;
const MAX_OUTPUT_BYTES = 120 * 1024;
const MAX_PROMPT_BYTES = 2048;
const MAX_TIMEOUT_MS = 5000;
const STARTUP_TIMEOUT_MS = 90000;
const MAX_INPUT_WAIT_MS = 120000;
const MAX_RUN_LIFETIME_MS = 300000;
const MAX_INPUT_REQUESTS = 100;
const MAX_OUTPUT_CHUNK_BYTES = 4096;
const MAX_OUTPUT_MESSAGES = 512;
const PREPARED_IDLE_MS = 120000;
const REPLENISH_DELAY_MS = 250;
/** Library loading before learner code runs: once a Run, never inside the active budget. */
const MAX_PREPARE_MS = 60000;
const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 256 * 1024;
const MAX_IMAGE_WIDTH = 1600;
const MAX_IMAGE_HEIGHT = 1200;
const MAX_IMAGE_BASE64 = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
const NUMPY_IMPORT = /^[ \t]*(?:import|from)[ \t]+numpy\b/m;
const CHART_IMPORT = /^[ \t]*(?:import|from)[ \t]+matplotlib\b/m;
function needsNumpy(code) { return NUMPY_IMPORT.test(code); }
function needsCharts(code) { return CHART_IMPORT.test(code); }
/** True when a Run loads pinned libraries first, so the frame and the app each grant one loading window. */
function librariesNeeded(request) {
    return needsNumpy(request.code) || needsCharts(request.code) || (request.followUp !== undefined && (needsNumpy(request.followUp) || needsCharts(request.followUp)));
}
/** Width and height from a base64 PNG's IHDR header, or null when it is not a PNG. */
function imageSize(value) {
    let head;
    try {
        head = atob(value.slice(0, 32));
    }
    catch {
        return null;
    }
    const byte = (index) => head.charCodeAt(index);
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];
    if (head.length < 24 || signature.some((expected, index) => byte(index) !== expected) || head.slice(12, 16) !== "IHDR")
        return null;
    const width = (byte(16) << 24 >>> 0) + (byte(17) << 16) + (byte(18) << 8) + byte(19);
    const height = (byte(20) << 24 >>> 0) + (byte(21) << 16) + (byte(22) << 8) + byte(23);
    return { width, height };
}
/** A chart is a base64 PNG within the byte and pixel limits. Nothing else is shown. */
function validImage(value) {
    if (typeof value !== "string" || value.length < 44 || value.length > MAX_IMAGE_BASE64 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value))
        return false;
    const size = imageSize(value);
    return size !== null && size.width > 0 && size.height > 0 && size.width <= MAX_IMAGE_WIDTH && size.height <= MAX_IMAGE_HEIGHT;
}
function validOutputChunk(value) {
    return record(value) && validId(value.runId) && Number.isInteger(value.sequence) && Number(value.sequence) >= 0 &&
        Number(value.sequence) < MAX_OUTPUT_MESSAGES && (value.stream === "stdout" || value.stream === "stderr") &&
        boundedString(value.text, MAX_OUTPUT_CHUNK_BYTES) && value.text.length > 0;
}
function validInputPrompt(value) {
    return record(value) && validId(value.runId) && validId(value.promptId) && boundedString(value.prompt, MAX_PROMPT_BYTES) &&
        Number.isInteger(value.index) && Number(value.index) >= 0 && Number(value.index) < MAX_INPUT_REQUESTS;
}
function validInputAnswer(value) {
    return record(value) && validId(value.runId) && validId(value.promptId) && boundedString(value.value, MAX_STDIN_BYTES) &&
        !value.value.includes("\n") && !value.value.includes("\r") && !value.value.includes("\0");
}
const MAX_WORKSPACE_FILES = 60;
const MAX_WORKSPACE_BYTES = 4 * 1024 * 1024;
const MAX_WORKSPACE_PATH = 240;
const MAX_WORKSPACE_DEPTH = 8;
/** What a Run may hand back: files the program wrote or changed. */
const MAX_RETURNED_FILES = 30;
const MAX_RETURNED_BYTES = 2 * 1024 * 1024;
/** A relative path of plain folder and file names: no `..`, `.`, empty part, backslash or control character. */
function validWorkspacePath(value) {
    if (typeof value !== "string" || value.length === 0 || value.length > MAX_WORKSPACE_PATH)
        return false;
    if (/[\\\u0000-\u001f\u007f]/.test(value))
        return false;
    const parts = value.split("/");
    return parts.length <= MAX_WORKSPACE_DEPTH && parts.every((part) => part.length > 0 && part.length <= 120 && part !== "." && part !== ".." && part.trim() === part);
}
function bytesValue(value) {
    return ArrayBuffer.isView(value) && Object.prototype.toString.call(value) === "[object Uint8Array]";
}
/** At most `maxFiles` distinct paths and `maxBytes` in all; no file may also be a folder of another. */
function validWorkspaceFiles(value, maxFiles = MAX_WORKSPACE_FILES, maxBytes = MAX_WORKSPACE_BYTES) {
    if (!Array.isArray(value) || value.length > maxFiles)
        return false;
    const paths = new Set();
    let total = 0;
    for (const item of value) {
        if (!record(item) || Object.keys(item).length !== 2 || !validWorkspacePath(item.path) || !bytesValue(item.data))
            return false;
        if (paths.has(item.path))
            return false;
        paths.add(item.path);
        total += item.data.byteLength;
        if (total > maxBytes)
            return false;
    }
    for (const path of paths) {
        const parts = path.split("/");
        for (let depth = 1; depth < parts.length; depth++)
            if (paths.has(parts.slice(0, depth).join("/")))
                return false;
    }
    return true;
}
const MAX_CHART_SERIES = 8;
const HEX_COLOUR = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const CHART_COLOUR_KEYS = ["ground", "ink", "muted", "grid", "series"];
const hexColour = (value) => typeof value === "string" && HEX_COLOUR.test(value);
function validChartColors(value) {
    if (!record(value))
        return false;
    const keys = Object.keys(value);
    if (keys.length !== CHART_COLOUR_KEYS.length || !keys.every((key) => CHART_COLOUR_KEYS.includes(key)))
        return false;
    const series = value.series;
    return hexColour(value.ground) && hexColour(value.ink) && hexColour(value.muted) && hexColour(value.grid) &&
        Array.isArray(series) && series.length > 0 && series.length <= MAX_CHART_SERIES && series.every(hexColour);
}
/**
 * Python that styles Matplotlib with validated colours. The runtime runs it once
 * after its chart setup (which binds `_pq_mpl`) and before learner code, so a
 * learner's own style calls still win.
 */
function chartStyleSource(colors) {
    const data = JSON.stringify(JSON.stringify(colors));
    return `import json as _pq_json\n_pq_c = _pq_json.loads(${data})\n` +
        `_pq_mpl.rcParams.update({\n` +
        `    "figure.facecolor": _pq_c["ground"], "axes.facecolor": _pq_c["ground"],\n` +
        `    "text.color": _pq_c["ink"], "axes.labelcolor": _pq_c["ink"],\n` +
        `    "axes.edgecolor": _pq_c["muted"], "xtick.color": _pq_c["muted"], "ytick.color": _pq_c["muted"],\n` +
        `    "grid.color": _pq_c["grid"], "legend.edgecolor": _pq_c["grid"],\n` +
        `    "axes.prop_cycle": _pq_mpl.cycler(color=_pq_c["series"]),\n` +
        `})\ndel _pq_c\n`;
}
function record(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function boundedString(value, maxBytes) {
    return typeof value === "string" && value.length <= maxBytes && new TextEncoder().encode(value).byteLength <= maxBytes;
}
function validId(value) {
    return typeof value === "string" && /^[a-f0-9-]{36}$/.test(value);
}
function validRequest(value) {
    if (!record(value) || !validId(value.runId) || !boundedString(value.code, MAX_CODE_BYTES))
        return false;
    if (!Number.isInteger(value.timeoutMs) || Number(value.timeoutMs) < 100 || Number(value.timeoutMs) > MAX_TIMEOUT_MS)
        return false;
    if (value.stdin !== undefined && !boundedString(value.stdin, MAX_STDIN_BYTES))
        return false;
    if (value.followUp !== undefined && !boundedString(value.followUp, MAX_CODE_BYTES))
        return false;
    if (value.interactive !== undefined && typeof value.interactive !== "boolean")
        return false;
    if (value.chartColors !== undefined && !validChartColors(value.chartColors))
        return false;
    if (value.files !== undefined && !validWorkspaceFiles(value.files))
        return false;
    if (value.answers !== undefined)
        return false; // Reject legacy replay requests.
    return true;
}
function validResponse(value) {
    if (!record(value) || !validId(value.runId) || !boundedString(value.stdout, MAX_OUTPUT_BYTES) || !boundedString(value.stderr, MAX_OUTPUT_BYTES))
        return false;
    if (![0, 1, 124, 130].includes(Number(value.exitCode)) || typeof value.exitCode !== "number" || typeof value.timedOut !== "boolean")
        return false;
    if (value.cancelled !== undefined && typeof value.cancelled !== "boolean")
        return false;
    if (value.needsInput !== undefined)
        return false; // Input is a non-final protocol event.
    if (value.inputUnavailable !== undefined && typeof value.inputUnavailable !== "boolean")
        return false;
    if (value.images !== undefined && (!Array.isArray(value.images) || value.images.length === 0 || value.images.length > MAX_IMAGES || !value.images.every(validImage)))
        return false;
    if (value.files !== undefined && !validWorkspaceFiles(value.files, MAX_RETURNED_FILES, MAX_RETURNED_BYTES))
        return false;
    if (value.removed !== undefined && (!Array.isArray(value.removed) || value.removed.length > MAX_WORKSPACE_FILES || !value.removed.every(validWorkspacePath)))
        return false;
    if (value.filesDropped !== undefined && (!Number.isInteger(value.filesDropped) || Number(value.filesDropped) < 1 || Number(value.filesDropped) > 10000))
        return false;
    return true;
}
/** Reject insecure, same-origin and credential-bearing runner URLs before loading any content. */
function runnerUrl(configured, appOrigin) {
    if (!configured)
        throw new Error("The isolated Python runner is not configured.");
    const url = new URL(configured);
    const app = new URL(appOrigin);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && ["localhost", "127.0.0.1", "[::1]"].includes(app.hostname);
    if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.origin === app.origin || url.username || url.password || url.search || url.hash || url.pathname !== "/python-runner.html") {
        throw new Error("Python requires a separate HTTPS execution origin and /python-runner.html URL.");
    }
    return url;
}

const OUTPUT_FLUSH_INTERVAL_MS = 16;
/** Coalesce bounded decoded output without creating a message for each write.
 * The runtime owns the aggregate byte cap. The first fragment is immediate;
 * subsequent writes flush on size/time, and input/result boundaries flush
 * explicitly. Timers also cover code that yields its Worker event loop.
 */
function createOutputBuffer(runId, send) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const queued = { stdout: [], stderr: [] };
    const seenFirstWrite = { stdout: false, stderr: false };
    let characters = 0;
    let sequence = 0;
    let lastFlush = 0;
    let timer;
    const flush = () => {
        clearTimeout(timer);
        timer = undefined;
        if (!characters)
            return;
        characters = 0;
        lastFlush = performance.now();
        for (const stream of ["stdout", "stderr"]) {
            const fragments = queued[stream];
            queued[stream] = [];
            if (!fragments.length || sequence >= MAX_OUTPUT_MESSAGES)
                continue;
            // Encode a batch once, rather than re-encoding its decreasing remainder
            // for every 4 KiB message. Split only before a UTF-8 leading byte.
            const bytes = encoder.encode(fragments.join(""));
            let start = 0;
            while (start < bytes.byteLength && sequence < MAX_OUTPUT_MESSAGES) {
                let end = Math.min(start + MAX_OUTPUT_CHUNK_BYTES, bytes.byteLength);
                if (end < bytes.byteLength)
                    while ((bytes[end] & 0xc0) === 0x80)
                        end--;
                send({ runId, sequence: sequence++, stream, text: decoder.decode(bytes.subarray(start, end)) });
                start = end;
            }
        }
    };
    const push = (stream, text) => {
        if (!text || sequence >= MAX_OUTPUT_MESSAGES)
            return;
        queued[stream].push(text);
        characters += text.length;
        // UTF-16 length is a cheap conservative flush threshold; flush enforces
        // the actual UTF-8 byte limit on each wire message. A stream's own first
        // write flushes immediately even if the other stream already advanced
        // the shared wire sequence counter.
        const firstWriteOnThisStream = !seenFirstWrite[stream];
        seenFirstWrite[stream] = true;
        if (firstWriteOnThisStream || characters >= MAX_OUTPUT_CHUNK_BYTES || performance.now() - lastFlush >= OUTPUT_FLUSH_INTERVAL_MS) {
            flush();
        }
        else if (timer === undefined) {
            timer = setTimeout(flush, OUTPUT_FLUSH_INTERVAL_MS);
        }
    };
    return { push, flush };
}

// No document, cookies, parent Window, filesystem mounts or application credentials are available here.
// The interpreter's own in-memory folder holds only copies of the files a Run hands in.
const realm = globalThis;
const PYODIDE_PATH = "/pyodide/v314.0.5/";
const send = realm.postMessage.bind(realm);
const moduleUrl = `${PYODIDE_PATH}pyodide.mjs`;
const { loadPyodide } = await import(/* webpackIgnore: true */ moduleUrl);
// The only packages a program may load come from this origin's pinned,
// hash-checked wheels. Never derive a package name or URL from learner code.
let python;
let interactiveInput = false;
try {
    // The bytes remain the integrity-pinned upstream standard library. A runtime
    // resource URL avoids advertising a ZIP download to browser download managers.
    python = await loadPyodide({ indexURL: PYODIDE_PATH, stdLibURL: `${PYODIDE_PATH}stdlib`, packageBaseUrl: new URL(PYODIDE_PATH, globalThis.location.href).href });
    // Exercise the pinned runtime's actual stack-switching path. A browser name
    // or the existence of a WebAssembly property alone is not a capability test.
    python.globals.set("_pq_probe", () => Promise.resolve("pylabs-input-probe"));
    try {
        interactiveInput = await python.runPythonAsync("from pyodide.ffi import run_sync as _pq_run_sync\n_pq_run_sync(_pq_probe())") === "pylabs-input-probe";
    }
    catch {
        // Batch stdin remains available in browsers without JSPI.
        interactiveInput = false;
    }
    send({ kind: "ready", interactiveInput });
}
catch {
    send({ kind: "startup-error" });
    throw new Error("Python asset initialization failed");
}
let consumed = false;
let waiting;
let answerBytes = 0;
realm.addEventListener("message", (event) => {
    if (record(event.data) && event.data.kind === "input-ping" && validId(event.data.nonce) && waiting && event.data.runId === waiting.input.runId && event.data.promptId === waiting.input.promptId) {
        send({ kind: "input-pong", runId: waiting.input.runId, promptId: waiting.input.promptId, nonce: event.data.nonce });
        return;
    }
    if (record(event.data) && event.data.kind === "input-answer" && validInputAnswer(event.data.answer)) {
        const answer = event.data.answer;
        if (!waiting || answer.runId !== waiting.input.runId || answer.promptId !== waiting.input.promptId)
            return;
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
    if (consumed || !validRequest(event.data))
        return;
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
function collectImages() {
    try {
        const value = python.runPython("'\\n'.join(_pq_images[:" + MAX_IMAGES + "])");
        return typeof value === "string" && value ? value.split("\n").filter(validImage).slice(0, MAX_IMAGES) : [];
    }
    catch {
        return [];
    }
}
/** The working folder of a workspace Run: Python's usual home, so os.getcwd() looks like a computer's. */
const WORKSPACE = "/home/pyodide";
const MAX_WALK_ENTRIES = 2000;
/** Every file under the working folder, by relative path. Bounded, and never follows outside it. */
function listWorkspace() {
    const found = new Map();
    const stack = [""];
    let seen = 0;
    while (stack.length && seen < MAX_WALK_ENTRIES) {
        const relative = stack.pop();
        const absolute = relative ? `${WORKSPACE}/${relative}` : WORKSPACE;
        let names;
        try {
            names = python.FS.readdir(absolute);
        }
        catch {
            continue;
        }
        for (const name of names) {
            if (name === "." || name === ".." || name === "__pycache__" || ++seen > MAX_WALK_ENTRIES)
                continue;
            const path = relative ? `${relative}/${name}` : name;
            try {
                const mode = python.FS.stat(`${WORKSPACE}/${path}`).mode;
                if (python.FS.isDir(mode))
                    stack.push(path);
                else if (python.FS.isFile(mode))
                    found.set(path, `${WORKSPACE}/${path}`);
            }
            catch { /* A vanished entry is simply not reported. */ }
        }
    }
    return found;
}
function sameBytes(left, right) {
    if (left.byteLength !== right.byteLength)
        return false;
    for (let index = 0; index < left.byteLength; index++)
        if (left[index] !== right[index])
            return false;
    return true;
}
/** Copies the Run's files in and makes their folder the working folder. */
function writeWorkspace(files) {
    python.FS.mkdirTree(WORKSPACE);
    const before = new Map();
    for (const [path, absolute] of listWorkspace()) {
        try {
            before.set(path, python.FS.readFile(absolute));
        }
        catch { /* unreadable: never reported */ }
    }
    for (const file of files) {
        const slash = file.path.lastIndexOf("/");
        if (slash > 0)
            python.FS.mkdirTree(`${WORKSPACE}/${file.path.slice(0, slash)}`);
        python.FS.writeFile(`${WORKSPACE}/${file.path}`, file.data);
        before.set(file.path, file.data);
    }
    python.FS.chdir(WORKSPACE);
    return before;
}
/** Files the program created or changed, and the handed-in files it deleted, within the return limits. */
function collectWorkspace(before, handedIn) {
    const now = listWorkspace();
    const files = [];
    let bytes = 0;
    let dropped = 0;
    for (const [path, absolute] of [...now].sort(([a], [b]) => a.localeCompare(b))) {
        if (!validWorkspacePath(path)) {
            dropped++;
            continue;
        }
        let data;
        try {
            data = python.FS.readFile(absolute);
        }
        catch {
            continue;
        }
        const old = before.get(path);
        if (old && sameBytes(old, data))
            continue;
        if (files.length >= MAX_RETURNED_FILES || bytes + data.byteLength > MAX_RETURNED_BYTES) {
            dropped++;
            continue;
        }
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
async function execute(request) {
    let used = 0;
    const stdout = [];
    const stderr = [];
    const outDecoder = new TextDecoder();
    const errDecoder = new TextDecoder();
    const encoder = new TextEncoder();
    let streamingStdout = true;
    const buffered = createOutputBuffer(request.runId, (chunk) => send({ kind: "output", chunk }));
    const flushOutput = buffered.flush;
    const capture = (stream, destination, decoder) => (buffer) => {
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
        }
        else {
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
    if (lines.at(-1) === "")
        lines.pop();
    let cursor = 0;
    const stdinBuffer = encoder.encode(request.stdin ?? "");
    let stdinTaken = false;
    // Pyodide appends newlines to string providers. Return exact UTF-8 bytes so
    // sys.stdin.read() and EOF preserve the supplied buffer, including no final LF.
    python.setStdin({ stdin: () => {
            if (stdinTaken || stdinBuffer.byteLength === 0)
                return undefined;
            stdinTaken = true;
            return stdinBuffer;
        } });
    let taken = 0;
    let inputUnavailable = false;
    answerBytes = encoder.encode(request.stdin ?? "").byteLength;
    python.globals.set("_pq_request_input", (prompt) => {
        if (!interactiveInput) {
            inputUnavailable = true;
            throw new Error("Interactive input is not available in this browser. Enter values in the standard input panel, then run again in batch mode.");
        }
        if (waiting || taken >= MAX_INPUT_REQUESTS)
            throw new Error("The program exceeded the input prompt limit.");
        // An explicitly supplied stdin buffer is consumed once, never replayed.
        if (cursor < lines.length)
            return Promise.resolve(lines[cursor++]);
        if (!request.interactive)
            throw new Error("EOFError: EOF when reading a line");
        const text = typeof prompt === "string" ? prompt : "";
        const input = { runId: request.runId, promptId: crypto.randomUUID(), prompt: new TextDecoder().decode(encoder.encode(text).subarray(0, MAX_PROMPT_BYTES - 4)), index: taken++ };
        return new Promise((resolve, reject) => {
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
    let workspace;
    try {
        // Before any learner code: the copies are in place when the program starts.
        if (request.files)
            workspace = writeWorkspace(request.files);
        charts = needsCharts(request.code) || (request.followUp !== undefined && needsCharts(request.followUp));
        const numpy = charts || needsNumpy(request.code) || (request.followUp !== undefined && needsNumpy(request.followUp));
        if (numpy) {
            // Loading and the first import run in the frame's bounded preparing
            // window, not the learner's active budget. No learner code has run yet.
            send({ kind: "libraries-loading", runId: request.runId });
            // Lock-file sha256 is enforced by checkIntegrity; the Worker serves only the pinned wheels.
            await python.loadPackage(charts ? "matplotlib" : "numpy", { checkIntegrity: true, messageCallback: () => { }, errorCallback: () => { } }).catch(() => {
                send({ kind: "libraries-loaded", runId: request.runId });
                throw new Error(charts ? "Charts could not load. Check your connection, then run again." : "NumPy could not load. Check your connection, then run again.");
            });
            if (charts) {
                python.runPython(CHART_SETUP);
                if (request.chartColors)
                    python.runPython(chartStyleSource(request.chartColors));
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
        await python.runPythonAsync(`_pq_builtins.exec(compile(${JSON.stringify(request.code)}, "<exec>", "exec"), _ns)\n` +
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
    }
    catch (caught) {
        exitCode = 1;
        // The output-flood abort surfaces from the write callback as an opaque
        // OSError traceback; report the real, actionable reason instead.
        error = floodAborted
            ? `The program produced too much output. Output is limited to ${MAX_OUTPUT_BYTES / 1024} KiB per run.`
            : caught instanceof Error ? caught.message : String(caught);
        if (!output)
            output = stdout.join("");
    }
    if (streamingStdout) {
        const tail = outDecoder.decode();
        if (tail) {
            output += tail;
            buffered.push("stdout", tail);
        }
    }
    const errTail = errDecoder.decode();
    if (errTail) {
        stderr.push(errTail);
        buffered.push("stderr", errTail);
    }
    flushOutput();
    const images = charts ? collectImages() : [];
    let changes = {};
    if (workspace && request.files) {
        try {
            changes = collectWorkspace(workspace, request.files);
        }
        catch {
            changes = {};
        }
    }
    const bounded = (text) => new TextDecoder().decode(encoder.encode(text).subarray(0, MAX_OUTPUT_BYTES - 4));
    send({ kind: "result", result: {
            runId: request.runId, stdout: bounded(output), stderr: bounded(stderr.join("") + error),
            exitCode, timedOut: false, ...(inputUnavailable ? { inputUnavailable: true } : {}), ...(images.length ? { images } : {}), ...changes,
        } });
    waiting = undefined;
}
