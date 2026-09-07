/**
 * Dedicated Pyodide execution Web Worker.
 *
 * Runs untrusted Python off the main UI thread.
 * The interpreter has no direct access to the application window DOM,
 * and an external watchdog on the main thread can terminate this worker
 * if execution exceeds deadlines or enters an infinite loop.
 */
/* global importScripts, loadPyodide */

const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.5/full/";

let pyodide = null;
let initPromise = null;

const INPUT_SHIM = `
import builtins as _pq_builtins
if not hasattr(_pq_builtins, '_pq_real_input'):
    _pq_builtins._pq_real_input = _pq_builtins.input
class _PqNeedsInput(Exception):
    pass
def _pq_input(prompt='', /):
    text = '' if prompt is None else str(prompt)
    value = _pq_take_input(text)
    if value is False:
        return _pq_real_input(text)
    if value is None:
        raise _PqNeedsInput(text)
    print(text + str(value))
    return str(value)
_pq_builtins.input = _pq_input
`;

async function initPyodide() {
  if (pyodide) return pyodide;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    importScripts(`${PYODIDE_URL}pyodide.js`);
    pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
    return pyodide;
  })();

  return initPromise;
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === "init") {
    try {
      await initPyodide();
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "error", error: String(err) });
    }
    return;
  }

  if (msg.type === "run") {
    const { id, source, stdin, answers = [], inject = {}, followUp } = msg;
    try {
      const python = await initPyodide();
      const chunks = [];
      let outputCapped = false;
      let totalBytes = 0;
      const MAX_BYTES = 120 * 1024;

      python.setStdout({
        batched: (text) => {
          if (outputCapped) return;
          if (totalBytes + text.length > MAX_BYTES) {
            outputCapped = true;
            const overflow = "\n[Output limit reached (120KB). Truncated.]\n";
            chunks.push(overflow);
            self.postMessage({ type: "output", id, text: overflow });
            return;
          }
          totalBytes += text.length;
          chunks.push(text);
          self.postMessage({ type: "output", id, text });
        },
      });

      python.setStderr({
        batched: (text) => {
          if (outputCapped) return;
          if (totalBytes + text.length > MAX_BYTES) {
            outputCapped = true;
            const overflow = "\n[Output limit reached (120KB). Truncated.]\n";
            chunks.push(overflow);
            self.postMessage({ type: "output", id, text: overflow });
            return;
          }
          totalBytes += text.length;
          chunks.push(text);
          self.postMessage({ type: "output", id, text });
        },
      });

      let pending = null;
      let consumed = 0;

      python.globals.set("_pq_take_input", (prompt) => {
        if (stdin !== undefined && stdin !== null) return false;
        if (consumed < answers.length) {
          const reply = answers[consumed];
          consumed += 1;
          return reply;
        }
        pending = { prompt: String(prompt || ""), index: consumed };
        return null;
      });

      const injectedCode = Object.entries(inject)
        .map(([k, v]) => `${k} = ${JSON.stringify(v)}\n`)
        .join("");

      const escapedSource = JSON.stringify(source);
      const escapedFollowUp = followUp ? JSON.stringify(followUp) : null;

      try {
        python.runPython(
          `import builtins, sys as _pq_sys, time as _pq_time\n` +
            `${INPUT_SHIM}\n` +
            `${injectedCode}_ns = {"__name__": "__main__"}\n` +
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
            `            raise _PqInfiniteLoopError("Execution timed out (5.0s limit).")\n` +
            `    return _pq_trace_guard\n` +
            `_pq_sys.settrace(_pq_trace_guard)\n` +
            `try:\n` +
            `    builtins.exec(compile(${escapedSource}, "<exec>", "exec"), _ns)\n` +
            `finally:\n` +
            `    _pq_sys.settrace(None)\n`,
        );

        const output = chunks.join("");

        if (escapedFollowUp) {
          python.runPython(
            `_ns["OUTPUT"] = ${JSON.stringify(output)}\n` +
              `_ns["LINES"] = ${JSON.stringify(
                output.replace(/\\n$/, "").split("\\n").filter((l) => l !== ""),
              )}\n` +
              `builtins.exec(compile(${escapedFollowUp}, "<tests>", "exec"), _ns)\n`,
          );
        }

        self.postMessage({
          type: "result",
          id,
          ok: true,
          output,
          error: "",
          errorLine: null,
        });
      } catch (runErr) {
        const raw = runErr instanceof Error ? runErr.message : String(runErr);
        if (pending && raw.includes("_PqNeedsInput")) {
          self.postMessage({
            type: "result",
            id,
            ok: false,
            output: chunks.join(""),
            error: "",
            errorLine: null,
            needsInput: pending,
          });
          return;
        }

        const lines = raw.split("\n");
        const kept = [];
        for (const line of lines) {
          if (line.includes("pyodide") || line.includes("_pq_trace_guard") || line.includes("/lib/python3")) continue;
          if (line.trim().startsWith('File "<exec>"')) {
            kept.push(line.replace('File "<exec>"', 'File "your code"'));
            continue;
          }
          kept.push(line);
        }
        const errorClean = kept.join("\n").replace(/<exec>/g, "your code").trim();

        const matches = [...raw.matchAll(/File "(?:<exec>|your code)", line (\\d+)/g)];
        const last = matches.at(-1);
        const errorLine = last ? Number(last[1]) : null;

        self.postMessage({
          type: "result",
          id,
          ok: false,
          output: chunks.join(""),
          error: errorClean,
          errorLine,
        });
      } finally {
        python.globals.delete("_pq_take_input");
      }
    } catch (fatalErr) {
      self.postMessage({
        type: "result",
        id,
        ok: false,
        output: "",
        error: String(fatalErr),
        errorLine: null,
      });
    }
  }
};
