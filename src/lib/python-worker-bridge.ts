import { MAX_INPUT_WAIT_MS, MAX_PREPARE_MS, MAX_RUN_LIFETIME_MS, MAX_STDIN_BYTES, MAX_OUTPUT_BYTES, MAX_TIMEOUT_MS, PREPARED_IDLE_MS, librariesNeeded, needsCharts, PROTOCOL, REPLENISH_DELAY_MS, STARTUP_TIMEOUT_MS, record, runnerUrl, validChartColors, validInputAnswer, validInputPrompt, validOutputChunk, validRequest, validResponse, type ChartColors, type InputPrompt, type ExecuteRequest, type ExecuteResponse } from "../../runner/src/protocol";
export type { ExecuteRequest, ExecuteResponse } from "../../runner/src/protocol";
export { runnerUrl } from "../../runner/src/protocol";

type BridgeOptions = { signal?: AbortSignal; onStarted?: () => void; onOutput?: (chunk: string) => void; onStderr?: (chunk: string) => void; onInitializationError?: () => void; onInput?: (input: InputPrompt) => void; onInputResumed?: () => void };
export type PreparationState = "idle" | "loading" | "ready" | "error";
type Pending = {
  request: ExecuteRequest; options: BridgeOptions; resolve: (result: ExecuteResponse) => void; cancel: () => void;
  started: boolean; sent: boolean; interactiveInput: boolean; sequence: number; bytes: number; stdout: string; stderr: string;
  inputCount: number; inputBytes: number; prompts: Set<string>; waiting?: InputPrompt; answeredPromptId?: string;
  remainingMs: number; activeSince?: number; timer?: ReturnType<typeof setTimeout>; lifetimeTimer?: ReturnType<typeof setTimeout>;
  /** The one library-loading window of a Run: "open" while loading, "used" after. */
  loading?: "open" | "used";
};
let coordinator: Coordinator | undefined;
let backgroundFailed = false;
// Mounting an editor (or a valid Run) activates preparation for the currently
// mounted editor lifetime; final unmount and pagehide reset it.
let activated = false;
let lifecycleAttached = false;
const leases = new Map<symbol, ((state: PreparationState) => void) | undefined>();
const safely = <T,>(callback: ((value: T) => void) | undefined, value: T): void => { try { callback?.(value); } catch { /* UI observers cannot retain an execution realm or disable its watchdog. */ } };
const notify = (state: PreparationState): void => { for (const callback of leases.values()) safely(callback, state); };
const visible = (): boolean => typeof document !== "undefined" && document.visibilityState !== "hidden";
function backgroundPrepare(): void {
  if (!activated || !visible() || backgroundFailed || leases.size === 0) return;
  try { obtain().prepare(); } catch { backgroundFailed = true; notify("error"); }
}
const onVisibility = (): void => {
  // A brief tab switch must not kill a suspended input prompt. Existing work is
  // still bounded by its active/input/absolute watchdogs and the idle timer.
  // An expired coordinator is not automatically recreated on a focus change.
  if (visible() && coordinator) backgroundPrepare();
};
const onPageHide = (): void => {
  // BFCache keeps JavaScript state alive. Returning to a previous page must not
  // silently reactivate downloads just because its earlier visit ran Python.
  activated = false;
  coordinator?.close("Execution stopped because this page was closed.");
};
function attachLifecycle(): void {
  if (lifecycleAttached) return;
  lifecycleAttached = true;
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("pageshow", backgroundPrepare);
}
function detachUnusedLifecycle(): void {
  if (!lifecycleAttached || coordinator || leases.size) return;
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("pagehide", onPageHide);
  window.removeEventListener("pageshow", backgroundPrepare);
  lifecycleAttached = false;
}

/** One trusted coordinator document and at most one unused/running interpreter per window. */
class Coordinator {
  readonly sessionId = crypto.randomUUID();
  readonly token = crypto.randomUUID(); // Correlation capability, never an application/session token.
  readonly frame = document.createElement("iframe");
  readonly url: URL;
  ready = false;
  prepared = false;
  closed = false;
  pending?: Pending;
  private preparing = false;
  private preparationTimer?: ReturnType<typeof setTimeout>;
  private idleTimer?: ReturnType<typeof setTimeout>;
  private replenishTimer?: ReturnType<typeof setTimeout>;
  constructor(url: URL) {
    this.url = url;
    this.frame.title = "Isolated Python execution";
    this.frame.hidden = true;
    this.frame.referrerPolicy = "no-referrer";
    this.frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
    this.frame.setAttribute("allow", "camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'");
  }
  mount(): void {
    window.addEventListener("message", this.receive);
    this.frame.onload = () => this.send("init");
    this.frame.onerror = () => this.unavailable("The isolated Python runner could not be loaded.");
    this.frame.src = this.url.href;
    document.body.append(this.frame);
  }
  private send(kind: string, fields: Record<string, unknown> = {}): void {
    if (!this.closed) this.frame.contentWindow?.postMessage({ protocol: PROTOCOL, kind, sessionId: this.sessionId, token: this.token, ...fields }, this.url.origin);
  }
  prepare(): void {
    if (!activated || leases.size === 0 || backgroundFailed || this.closed || this.pending || this.prepared || this.preparing || !visible()) return;
    clearTimeout(this.replenishTimer);
    this.preparing = true;
    notify("loading");
    if (this.closed || this.pending || !this.preparing) return;
    this.preparationTimer = setTimeout(() => this.unavailable("Python startup timed out. Check the runner connection and try again.", true), STARTUP_TIMEOUT_MS + 1000);
    if (this.ready) this.send("prepare");
  }
  execute(request: ExecuteRequest, options: BridgeOptions): Promise<ExecuteResponse> {
    clearTimeout(this.idleTimer);
    clearTimeout(this.replenishTimer);
    clearTimeout(this.preparationTimer);
    this.preparing = false;
    this.prepared = false;
    if (this.pending) {
      const prior = this.pending;
      clearTimeout(prior.timer);
      clearTimeout(prior.lifetimeTimer);
      prior.options.signal?.removeEventListener("abort", prior.cancel);
      prior.resolve({
        runId: prior.request.runId,
        stdout: prior.stdout,
        stderr: "Execution cancelled by new run.",
        exitCode: 130,
        timedOut: false,
        cancelled: true,
      });
      this.pending = undefined;
    }
    return new Promise((resolve) => {
      const pending: Pending = { request, options, resolve, cancel: () => this.close("Execution stopped. Run again to start a fresh interpreter."), started: false, sent: false, interactiveInput: false, sequence: 0, bytes: 0, stdout: "", stderr: "", inputCount: 0, inputBytes: 0, prompts: new Set(), remainingMs: request.timeoutMs };
      this.pending = pending;
      pending.timer = setTimeout(() => this.unavailable("Python startup timed out. Check the runner connection and try again.", true), STARTUP_TIMEOUT_MS + 1000);
      options.signal?.addEventListener("abort", pending.cancel, { once: true });
      if (options.signal?.aborted) pending.cancel();
      else if (this.ready) this.dispatch(pending);
    });
  }
  private dispatch(pending: Pending): void {
    if (pending.sent || this.closed) return;
    pending.sent = true;
    this.send("execute", { runId: pending.request.runId, request: pending.request });
  }
  private armActive(pending: Pending): void {
    clearTimeout(pending.timer);
    pending.activeSince = Date.now();
    pending.timer = setTimeout(() => this.close("Execution exceeded its active time limit.", 124), pending.remainingMs + 250);
  }
  answer(input: InputPrompt, value: string): boolean {
    const pending = this.pending;
    const answer = { runId: input.runId, promptId: input.promptId, value };
    if (this.closed || !pending?.waiting || !validInputAnswer(answer) ||
        input.runId !== pending.request.runId || input.promptId !== pending.waiting.promptId || input.index !== pending.waiting.index) return false;
    const size = new TextEncoder().encode(value).byteLength + 1;
    if (pending.inputBytes + size > MAX_STDIN_BYTES) return false;
    pending.inputBytes += size;
    pending.answeredPromptId = pending.waiting.promptId;
    pending.waiting = undefined;
    // Charge delivery/ack time to the active budget; repeated acknowledgements
    // must never reset either the remaining budget or the absolute deadline.
    this.armActive(pending);
    this.send("input-answer", { runId: answer.runId, answer });
    return true;
  }
  private finish(result: ExecuteResponse): void {
    const pending = this.pending;
    if (!pending) return;
    this.pending = undefined;
    clearTimeout(pending.timer);
    clearTimeout(pending.lifetimeTimer);
    pending.options.signal?.removeEventListener("abort", pending.cancel);
    // Flush any bounded tail that was buffered, including before an exception.
    if (result.stdout.startsWith(pending.stdout)) {
      const tail = result.stdout.slice(pending.stdout.length);
      if (tail) safely(pending.options.onOutput, tail);
    }
    if (result.stderr.startsWith(pending.stderr)) {
      const tail = result.stderr.slice(pending.stderr.length);
      if (tail) safely(pending.options.onStderr, tail);
    }
    pending.resolve(result);
    if (this.closed || this.pending) return;
    if (result.timedOut || result.cancelled) this.close();
    else {
      notify("idle");
      if (this.closed || this.pending) return;
      if (activated && leases.size > 0 && visible()) this.replenishTimer = setTimeout(() => this.prepare(), REPLENISH_DELAY_MS);
      this.idleTimer = setTimeout(() => this.close(), PREPARED_IDLE_MS);
    }
  }
  private unavailable(message: string, timedOut = false): void {
    backgroundFailed = true; // An unavailable runner never causes an automatic restart loop.
    const pending = this.pending;
    if (pending && !pending.started) safely(pending.options.onInitializationError, undefined);
    this.close(message, timedOut ? 124 : 1);
    notify("error");
  }
  close(message = "Execution stopped.", exitCode: 1 | 124 | 130 = 130): void {
    if (this.closed) return;
    this.send("dispose");
    this.closed = true;
    clearTimeout(this.preparationTimer);
    clearTimeout(this.idleTimer);
    clearTimeout(this.replenishTimer);
    window.removeEventListener("message", this.receive);
    this.frame.onload = null;
    this.frame.onerror = null;
    this.frame.remove();
    this.prepared = false;
    const pending = this.pending;
    this.pending = undefined;
    if (pending) {
      clearTimeout(pending.timer);
      clearTimeout(pending.lifetimeTimer);
      pending.options.signal?.removeEventListener("abort", pending.cancel);
      pending.resolve({ runId: pending.request.runId, stdout: pending.stdout, stderr: message, exitCode, timedOut: exitCode === 124, cancelled: exitCode === 130 });
    }
    if (coordinator === this) coordinator = undefined;
    notify("idle");
    detachUnusedLifecycle();
  }
  private receive = (event: MessageEvent<unknown>): void => {
    if (this.closed || event.source !== this.frame.contentWindow || event.origin !== this.url.origin || !record(event.data)) return;
    const message = event.data;
    if (message.protocol !== PROTOCOL || message.sessionId !== this.sessionId || message.token !== this.token) return;
    if (message.kind === "ready" && !this.ready) {
      this.ready = true;
      if (this.pending) this.dispatch(this.pending);
      else if (this.preparing) this.send("prepare");
      return;
    }
    if (!this.ready) return;
    if (message.kind === "prepared" && !this.pending && this.preparing) {
      clearTimeout(this.preparationTimer);
      this.preparing = false;
      this.prepared = true;
      clearTimeout(this.idleTimer);
      this.idleTimer = setTimeout(() => this.close(), PREPARED_IDLE_MS);
      notify("ready");
      return;
    }
    if (message.kind === "unavailable") { this.unavailable("Python assets could not load. Check the runner connection or whether a browser extension/download manager blocked the Python files, then try again.", message.timedOut === true); return; }
    if (message.kind === "idle" && !this.pending) { this.close(); return; }
    const pending = this.pending;
    if (!pending || !pending.sent || message.runId !== pending.request.runId) return;
    if (message.kind === "started" && !pending.started && typeof message.interactiveInput === "boolean") {
      pending.started = true;
      pending.interactiveInput = message.interactiveInput;
      pending.lifetimeTimer = setTimeout(() => this.close("Execution reached its total session time limit.", 124), MAX_RUN_LIFETIME_MS + 250);
      this.armActive(pending);
      safely(pending.options.onStarted, undefined);
    } else if (message.kind === "libraries-loading" && pending.started && pending.loading === undefined && pending.sequence === 0 &&
        pending.inputCount === 0 && !pending.waiting && librariesNeeded(pending.request)) {
      // Pinned wheels load before any learner code, once a Run and bounded, matching
      // the frame's own window; the absolute lifetime keeps running.
      if (pending.activeSince !== undefined) pending.remainingMs -= Math.max(0, Date.now() - pending.activeSince);
      pending.activeSince = undefined;
      pending.loading = "open";
      clearTimeout(pending.timer);
      pending.timer = setTimeout(() => this.close("Loading Python libraries took too long. Check your connection, then run again.", 124), MAX_PREPARE_MS + 250);
    } else if (message.kind === "libraries-loaded" && pending.loading === "open") {
      pending.loading = "used";
      if (pending.remainingMs <= 0) { this.close("Execution exceeded its active time limit.", 124); return; }
      this.armActive(pending);
    } else if (message.kind === "input" &&pending.started && pending.request.interactive && pending.interactiveInput &&
        !pending.waiting && !pending.answeredPromptId && validInputPrompt(message.input) &&
        message.input.runId === pending.request.runId && message.input.index === pending.inputCount && !pending.prompts.has(message.input.promptId)) {
      if (pending.activeSince !== undefined) pending.remainingMs -= Math.max(0, Date.now() - pending.activeSince);
      if (pending.remainingMs <= 0) { this.close("Execution exceeded its active time limit.", 124); return; }
      pending.activeSince = undefined;
      clearTimeout(pending.timer);
      pending.waiting = Object.freeze({ ...message.input });
      pending.prompts.add(message.input.promptId);
      pending.inputCount++;
      pending.timer = setTimeout(() => this.close("Input wait timed out. Run again when ready.", 124), MAX_INPUT_WAIT_MS + 250);
      safely(pending.options.onInput, pending.waiting);
    } else if (message.kind === "resumed" && pending.started && pending.answeredPromptId && message.promptId === pending.answeredPromptId) {
      pending.answeredPromptId = undefined;
      safely(pending.options.onInputResumed, undefined);
    } else if (message.kind === "output" && pending.started && validOutputChunk(message.chunk) && message.chunk.runId === pending.request.runId && message.chunk.sequence === pending.sequence) {
      const bytes = new TextEncoder().encode(message.chunk.text).byteLength;
      if (pending.bytes + bytes > MAX_OUTPUT_BYTES) return;
      pending.bytes += bytes;
      pending.sequence++;
      pending[message.chunk.stream] += message.chunk.text;
      safely(message.chunk.stream === "stdout" ? pending.options.onOutput : pending.options.onStderr, message.chunk.text);
    } else if (message.kind === "result" && validResponse(message.result) && message.result.runId === pending.request.runId) {
      // Successful execution cannot complete before the independent worker started.
      if (!pending.started && message.result.exitCode === 0) return;
      if (!pending.started) {
        backgroundFailed = true;
        safely(pending.options.onInitializationError, undefined);
        this.finish(message.result);
        this.close();
        notify("error");
        return;
      }
      this.finish(message.result);
    }
  };
}
function obtain(): Coordinator {
  if (coordinator && !coordinator.closed) return coordinator;
  const url = runnerUrl(process.env.NEXT_PUBLIC_PYTHON_RUNNER_URL, window.location.origin);
  const created = new Coordinator(url);
  attachLifecycle();
  coordinator = created;
  try { created.mount(); } catch (error) { created.close(); throw error; }
  return created;
}
/** Register an editor lease. Preparation begins as soon as this editor is
 * mounted, so the interpreter is warm by the time a learner clicks Run;
 * release on editor/lesson unmount. */
export function prewarmInWorker(onState?: (state: PreparationState) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const lease = Symbol("python-preparation");
  leases.set(lease, onState);
  attachLifecycle();
  activated = true;
  if (coordinator?.prepared) safely(onState, "ready");
  else {
    safely(onState, backgroundFailed ? "error" : "idle");
    backgroundPrepare();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    leases.delete(lease);
    if (leases.size === 0) {
      activated = false;
      backgroundFailed = false;
      coordinator?.close("Execution stopped because the editor was closed.");
    }
    detachUnusedLifecycle();
  };
}
export function isPythonPrepared(): boolean { return coordinator?.prepared === true; }
/** Deliver one line only to the exact live prompt; never execute source again. */
export function submitInputInWorker(input: InputPrompt, value: string): boolean {
  return validInputPrompt(input) && coordinator?.answer(input, value) === true;
}
/** Explicit Stop tears down the coordinator and its Worker; Run creates a fresh realm. */
export function stopPython(): void { coordinator?.close("Execution stopped. Run again to start a fresh interpreter."); }
/** Token names a chart is drawn with: the code ground, its text, and one series colour per family. */
const CHART_SERIES_TOKENS = ["primary", "info", "highlight", "warning", "danger"];
/**
 * The page's chart colours, read from its design tokens at Run time, so a chart
 * matches the current theme. Anything but hex values (or no styles) sends none,
 * and Matplotlib keeps its own colours.
 */
function themeChartColors(): ChartColors | undefined {
  if (typeof getComputedStyle !== "function" || !document.documentElement) return undefined;
  const style = getComputedStyle(document.documentElement);
  // The CSS build shortens #ffffff to #fff; the runner takes only the long forms.
  const token = (name: string) => {
    const value = style.getPropertyValue(`--${name}`).trim().toLowerCase();
    return /^#[0-9a-f]{3,4}$/.test(value) ? `#${[...value.slice(1)].map((digit) => digit + digit).join("")}` : value;
  };
  const colors = { ground: token("code-ground"), ink: token("foreground"), muted: token("muted-foreground"), grid: token("border"), series: CHART_SERIES_TOKENS.map(token) };
  return validChartColors(colors) ? colors : undefined;
}
export function executeInWorker(input: Omit<ExecuteRequest, "runId">, options: BridgeOptions = {}): Promise<ExecuteResponse> {
  if (typeof window === "undefined") return Promise.reject(new Error("Python runs only in the browser."));
  const secure = window.isSecureContext !== false && typeof crypto.randomUUID === "function";
  const charts = needsCharts(input.code) || (input.followUp !== undefined && needsCharts(input.followUp));
  const chartColors = input.chartColors ?? (charts ? themeChartColors() : undefined);
  const request: ExecuteRequest = { ...input, ...(chartColors ? { chartColors } : {}), runId: secure ? crypto.randomUUID() : "00000000-0000-4000-8000-000000000000", timeoutMs: Math.min(input.timeoutMs, MAX_TIMEOUT_MS) };
  if (!validRequest(request)) return Promise.reject(new Error("Code or input exceeds the runner limits."));
  if (options.signal?.aborted) return Promise.resolve({ runId: request.runId, stdout: "", stderr: "Execution stopped.", exitCode: 130, timedOut: false, cancelled: true });
  const unavailable = (stderr: string): Promise<ExecuteResponse> => {
    backgroundFailed = true;
    safely(options.onInitializationError, undefined);
    return Promise.resolve({ runId: request.runId, stdout: "", stderr, exitCode: 1, timedOut: false });
  };
  if (!secure) return unavailable("Python needs a secure browser context. Open the app over HTTPS, or use localhost or 127.0.0.1 for local development.");
  try { runnerUrl(process.env.NEXT_PUBLIC_PYTHON_RUNNER_URL, window.location.origin); }
  catch { return unavailable("Python runner configuration is missing or invalid. The site operator must set NEXT_PUBLIC_PYTHON_RUNNER_URL to /python-runner.html on the separate runner origin, then restart or rebuild the app."); }
  if (coordinator?.pending) stopPython();
  backgroundFailed = false; // Deliberate Run permits retry after a failed background initialization.
  activated = leases.size > 0;
  try { return obtain().execute(request, options); }
  catch { return unavailable("This browser could not create the isolated Python runner. Reload the page and check that the runner server is available."); }
}
