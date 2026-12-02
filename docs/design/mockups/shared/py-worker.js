// R1 mockup only: runs one learner program in this worker and is then thrown away (the app's rule: one clean
// interpreter per program, never reused). The app runs Python on a separate runner origin; this mockup has no
// app data, cookies or accounts, so a plain module worker is enough here.
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.5/full/pyodide.mjs';

const ready = loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v314.0.5/full/' })
  .then((py) => { postMessage({ type: 'ready' }); return py; })
  .catch((err) => { postMessage({ type: 'load-error', message: String(err && err.message || err) }); throw err; });

let used = false;
onmessage = async (e) => {
  const { code } = e.data || {};
  if (used || typeof code !== 'string' || code.length > 20000) return;
  used = true;
  let py;
  try { py = await ready; } catch { return; }
  let sent = 0;
  const emit = (text, stream) => {
    if (sent > 20000) return;
    sent += text.length;
    postMessage({ type: 'out', stream, text });
  };
  py.setStdout({ batched: (s) => emit(s + '\n', 'out') });
  py.setStderr({ batched: (s) => emit(s + '\n', 'err') });
  const started = performance.now();
  try {
    await py.runPythonAsync(code);
    postMessage({ type: 'done', ok: true, ms: Math.round(performance.now() - started) });
  } catch (err) {
    const msg = String(err && err.message || err);
    const last = msg.trim().split('\n').slice(-1)[0];
    postMessage({ type: 'done', ok: false, error: last, ms: Math.round(performance.now() - started) });
  }
};
