/**
 * Step through (WI-20): watch a short program run one line at a time. The
 * learner's code runs in the same disposable runner as any Run, wrapped in a
 * small tracer written here (sys.settrace, the learner's own file only). The
 * tracer prints one marked JSON line; everything it returns is untrusted and
 * checked by `parseTrace` before the page shows it. Nothing runs on the server.
 * Pure and dependency free, so client components can import it.
 */

export const STEP_LIMITS = {
  /** Steps recorded before the program is stopped. */
  steps: 300,
  /** Lines of code step through accepts. */
  lines: 60,
  /** Variables shown for one step. */
  variables: 20,
  /** Characters of one value. */
  value: 80,
  /** Characters of output kept. */
  output: 8000,
  /** Bytes of recorded steps, inside the runner's output limit. */
  bytes: 90_000,
} as const;

export const STEP_MESSAGES = {
  steps: `Stopped after ${STEP_LIMITS.steps} steps. Step through works best on short programs.`,
  size: "Stopped early: the values got too long to record. Step through works best on short programs.",
  input: "Step through does not support input() yet. Replace it with a value to try it.",
  lines: `Step through works on programs of up to ${STEP_LIMITS.lines} lines.`,
  empty: "Write a few lines of code first, then step through them.",
} as const;

export type StopReason = "steps" | "size" | "input";
/** One recorded line, already rebuilt into the full set of variables in scope. */
export type Step = {
  /** The line about to run, from 1; null for the state after the program ended. */
  line: number | null;
  /** The function running, or null for the main program. */
  scope: string | null;
  vars: [name: string, value: string][];
  /** Names whose value is new or changed since the step before. */
  changed: string[];
  /** Output printed before this step, as a length of `StepTrace.output`. */
  outputLength: number;
};
export type StepTrace = {
  steps: Step[];
  output: string;
  stopped: StopReason | null;
  error: { type: string; message: string; line: number | null } | null;
};

/** Why a source cannot be stepped through before it runs, or null when it can. */
export function stepSourceProblem(source: string): keyof typeof STEP_MESSAGES | null {
  const lines = source.replace(/\s+$/, "").split("\n");
  if (!source.trim()) return "empty";
  if (lines.length > STEP_LIMITS.lines) return "lines";
  // A call written in the code; the tracer also stops one built at run time.
  if (/(^|[^\w.])input\s*\(/m.test(source.replace(/#.*$/gm, ""))) return "input";
  return null;
}

/** A random marker for one run, so printed text cannot pass as the tracer's result. */
export function traceMarker(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return `@@pylabs-trace-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}@@`;
}

/** The program that runs the learner's code under the tracer. */
export function buildTraceProgram(source: string, marker: string): string {
  // JSON inside a Python string literal: json.loads gives back the exact source.
  const literal = JSON.stringify(JSON.stringify(source));
  const markerLiteral = JSON.stringify(marker);
  return `import builtins as _b, io as _io, json as _j, sys as _s, types as _t
_SRC = _j.loads(${literal})
_MARK = ${markerLiteral}
_STEPS, _VARS, _VALUE, _OUT, _BYTES = ${STEP_LIMITS.steps}, ${STEP_LIMITS.variables}, ${STEP_LIMITS.value}, ${STEP_LIMITS.output}, ${STEP_LIMITS.bytes}
class _Stop(BaseException):
    pass
class _NoInput(BaseException):
    pass
_rec = []
_st = {"reason": None, "bytes": 0, "prev": {}}
_buf = _io.StringIO()
def _cut(text):
    return text if len(text) <= _VALUE else text[: _VALUE - 3] + "..."
def _show(value):
    if isinstance(value, _t.FunctionType):
        return "function " + value.__name__ + "()"
    if isinstance(value, type):
        return "class " + value.__name__
    try:
        return _cut(repr(value))
    except BaseException:
        return "(cannot show this value)"
def _vars(frame):
    out = {}
    for name, value in list(frame.f_locals.items()):
        if name.startswith("__") or isinstance(value, _t.ModuleType):
            continue
        out[name] = _show(value)
        if len(out) >= _VARS:
            break
    return out
def _record(line, scope, now):
    prev = _st["prev"]
    step = {"l": line, "f": scope, "s": {k: v for k, v in now.items() if prev.get(k) != v}, "o": min(_buf.tell(), _OUT)}
    gone = [k for k in prev if k not in now]
    if gone:
        step["d"] = gone
    size = len(_j.dumps(step))
    if len(_rec) >= _STEPS:
        _st["reason"] = "steps"
        raise _Stop
    if _st["bytes"] + size > _BYTES:
        _st["reason"] = "size"
        raise _Stop
    _st["bytes"] += size
    _st["prev"] = now
    _rec.append(step)
def _trace(frame, event, arg):
    if frame.f_code.co_filename != "<step>" or _st["reason"]:
        return None
    if event == "line":
        scope = frame.f_code.co_name
        _record(frame.f_lineno, None if scope == "<module>" else scope, _vars(frame))
    return _trace
def _no_input(*args, **kwargs):
    _st["reason"] = "input"
    raise _NoInput
_g = {"__name__": "__main__", "__builtins__": dict(vars(_b), input=_no_input)}
_err = None
_old = _s.stdout
try:
    _code = compile(_SRC, "<step>", "exec")
    _s.stdout = _buf
    _s.settrace(_trace)
    exec(_code, _g)
except (_Stop, _NoInput, SystemExit):
    pass
except BaseException as _e:
    _line = getattr(_e, "lineno", None) if isinstance(_e, SyntaxError) else None
    _tb = _e.__traceback__
    while _tb is not None:
        if _tb.tb_frame.f_code.co_filename == "<step>":
            _line = _tb.tb_lineno
        _tb = _tb.tb_next
    _err = {"t": type(_e).__name__, "m": _cut(str(_e)), "l": _line}
finally:
    _s.settrace(None)
    _s.stdout = _old
if not _st["reason"]:
    try:
        _record(None, None, {k: _show(v) for k, v in list(_g.items()) if not k.startswith("__") and not isinstance(v, _t.ModuleType)})
    except _Stop:
        pass
print(_MARK + _j.dumps({"steps": _rec, "out": _buf.getvalue()[:_OUT], "stop": _st["reason"], "err": _err}))
`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const shortText = (value: unknown, max: number): value is string => typeof value === "string" && value.length <= max;
const lineNumber = (value: unknown) => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= STEP_LIMITS.lines;

/**
 * Reads the tracer's line from a run's output and rebuilds each step's
 * variables. Returns null when the line is missing or anything in it is out of
 * shape, so a learner's printed text can never draw the step view.
 */
export function parseTrace(stdout: string, marker: string): StepTrace | null {
  const line = stdout.split("\n").findLast((text) => text.startsWith(marker));
  if (!line) return null;
  let data: unknown;
  try {
    data = JSON.parse(line.slice(marker.length));
  } catch {
    return null;
  }
  if (!isRecord(data) || !Array.isArray(data.steps) || data.steps.length > STEP_LIMITS.steps + 1) return null;
  if (!shortText(data.out, STEP_LIMITS.output)) return null;
  const stopped = data.stop === null || data.stop === "steps" || data.stop === "size" || data.stop === "input" ? data.stop : undefined;
  if (stopped === undefined) return null;
  let error: StepTrace["error"] = null;
  if (data.err !== null) {
    const err = data.err;
    if (!isRecord(err) || !shortText(err.t, 80) || !shortText(err.m, STEP_LIMITS.value) || !(err.l === null || Number.isInteger(err.l))) return null;
    error = { type: err.t, message: err.m, line: lineNumber(err.l) ? Number(err.l) : null };
  }
  const steps: Step[] = [];
  let scope = new Map<string, string>();
  // "Changed" compares a step with the last step in the same function, so
  // returning from a call does not mark every variable of the caller as new.
  const lastIn = new Map<string, Map<string, string>>();
  for (const raw of data.steps) {
    if (!isRecord(raw) || !isRecord(raw.s)) return null;
    if (!(raw.l === null || lineNumber(raw.l))) return null;
    if (!(raw.f === null || shortText(raw.f, 80))) return null;
    if (!Number.isInteger(raw.o) || Number(raw.o) < 0 || Number(raw.o) > data.out.length) return null;
    const set = Object.entries(raw.s);
    if (set.length > STEP_LIMITS.variables || set.some(([name, value]) => name.length > 80 || !shortText(value, STEP_LIMITS.value))) return null;
    const gone = raw.d ?? [];
    if (!Array.isArray(gone) || gone.length > 200 || gone.some((name) => typeof name !== "string")) return null;
    const next = new Map(scope);
    for (const name of gone as string[]) next.delete(name);
    for (const [name, value] of set) next.set(name, value as string);
    if (next.size > STEP_LIMITS.variables) return null;
    scope = next;
    const key = raw.f === null ? "" : `f:${raw.f as string}`;
    const before = lastIn.get(key);
    lastIn.set(key, next);
    steps.push({
      line: raw.l === null ? null : Number(raw.l),
      scope: raw.f as string | null,
      vars: [...next.entries()],
      changed: [...next.entries()].filter(([name, value]) => before?.get(name) !== value).map(([name]) => name),
      outputLength: Number(raw.o),
    });
  }
  return { steps, output: data.out, stopped, error };
}
