/** Shared, dependency-free protocol. All content coming back from Python is untrusted. */
export const PROTOCOL = "pylabs-python-v3";
export const MAX_CODE_BYTES = 64 * 1024;
export const MAX_STDIN_BYTES = 16 * 1024;
export const MAX_OUTPUT_BYTES = 120 * 1024;
export const MAX_PROMPT_BYTES = 2048;
export const MAX_TIMEOUT_MS = 5000;
export const STARTUP_TIMEOUT_MS = 90000;
export const MAX_INPUT_WAIT_MS = 120000;
export const MAX_RUN_LIFETIME_MS = 300000;
export const MAX_INPUT_REQUESTS = 100;
export const MAX_OUTPUT_CHUNK_BYTES = 4096;
export const MAX_OUTPUT_MESSAGES = 512;
export const PREPARED_IDLE_MS = 120000;
export const REPLENISH_DELAY_MS = 250;
/** Library loading before learner code runs: once a Run, never inside the active budget. */
export const MAX_PREPARE_MS = 60000;
export const MAX_IMAGES = 4;
export const MAX_IMAGE_BYTES = 256 * 1024;
export const MAX_IMAGE_WIDTH = 1600;
export const MAX_IMAGE_HEIGHT = 1200;
const MAX_IMAGE_BASE64 = Math.ceil(MAX_IMAGE_BYTES / 3) * 4;
const NUMPY_IMPORT = /^[ \t]*(?:import|from)[ \t]+numpy\b/m;
const CHART_IMPORT = /^[ \t]*(?:import|from)[ \t]+matplotlib\b/m;
export function needsNumpy(code: string): boolean { return NUMPY_IMPORT.test(code); }
export function needsCharts(code: string): boolean { return CHART_IMPORT.test(code); }
/** True when a Run loads pinned libraries first, so the frame and the app each grant one loading window. */
export function librariesNeeded(request: Pick<ExecuteRequest, "code" | "followUp">): boolean {
  return needsNumpy(request.code) || needsCharts(request.code) || (request.followUp !== undefined && (needsNumpy(request.followUp) || needsCharts(request.followUp)));
}
/** Width and height from a base64 PNG's IHDR header, or null when it is not a PNG. */
export function imageSize(value: string): { width: number; height: number } | null {
  let head: string;
  try { head = atob(value.slice(0, 32)); } catch { return null; }
  const byte = (index: number) => head.charCodeAt(index);
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (head.length < 24 || signature.some((expected, index) => byte(index) !== expected) || head.slice(12, 16) !== "IHDR") return null;
  const width = (byte(16) << 24 >>> 0) + (byte(17) << 16) + (byte(18) << 8) + byte(19);
  const height = (byte(20) << 24 >>> 0) + (byte(21) << 16) + (byte(22) << 8) + byte(23);
  return { width, height };
}
/** A chart is a base64 PNG within the byte and pixel limits. Nothing else is shown. */
export function validImage(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 44 || value.length > MAX_IMAGE_BASE64 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
  const size = imageSize(value);
  return size !== null && size.width > 0 && size.height > 0 && size.width <= MAX_IMAGE_WIDTH && size.height <= MAX_IMAGE_HEIGHT;
}
export type OutputChunk = { runId: string; sequence: number; stream: "stdout" | "stderr"; text: string };
export function validOutputChunk(value: unknown): value is OutputChunk {
  return record(value) && validId(value.runId) && Number.isInteger(value.sequence) && Number(value.sequence) >= 0 &&
    Number(value.sequence) < MAX_OUTPUT_MESSAGES && (value.stream === "stdout" || value.stream === "stderr") &&
    boundedString(value.text, MAX_OUTPUT_CHUNK_BYTES) && value.text.length > 0;
}
export type InputPrompt = { runId: string; promptId: string; prompt: string; index: number };
export type InputAnswer = { runId: string; promptId: string; value: string };
export function validInputPrompt(value: unknown): value is InputPrompt {
  return record(value) && validId(value.runId) && validId(value.promptId) && boundedString(value.prompt, MAX_PROMPT_BYTES) &&
    Number.isInteger(value.index) && Number(value.index) >= 0 && Number(value.index) < MAX_INPUT_REQUESTS;
}
export function validInputAnswer(value: unknown): value is InputAnswer {
  return record(value) && validId(value.runId) && validId(value.promptId) && boundedString(value.value, MAX_STDIN_BYTES) &&
    !value.value.includes("\n") && !value.value.includes("\r") && !value.value.includes("\0");
}
/**
 * The learner's own files for one Run (the Playground's Files panel). Python
 * finds them in its working folder, so `open("data/scores.txt")` works as on a
 * computer. Paths are relative, with `/` between folders; bytes are copied in.
 */
export type WorkspaceFile = { path: string; data: Uint8Array };
export const MAX_WORKSPACE_FILES = 60;
export const MAX_WORKSPACE_BYTES = 4 * 1024 * 1024;
export const MAX_WORKSPACE_PATH = 240;
export const MAX_WORKSPACE_DEPTH = 8;
/** What a Run may hand back: files the program wrote or changed. */
export const MAX_RETURNED_FILES = 30;
export const MAX_RETURNED_BYTES = 2 * 1024 * 1024;
/** A relative path of plain folder and file names: no `..`, `.`, empty part, backslash or control character. */
export function validWorkspacePath(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_WORKSPACE_PATH) return false;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return false;
  const parts = value.split("/");
  return parts.length <= MAX_WORKSPACE_DEPTH && parts.every((part) => part.length > 0 && part.length <= 120 && part !== "." && part !== ".." && part.trim() === part);
}
function bytesValue(value: unknown): value is Uint8Array {
  return ArrayBuffer.isView(value) && Object.prototype.toString.call(value) === "[object Uint8Array]";
}
/** At most `maxFiles` distinct paths and `maxBytes` in all; no file may also be a folder of another. */
export function validWorkspaceFiles(value: unknown, maxFiles = MAX_WORKSPACE_FILES, maxBytes = MAX_WORKSPACE_BYTES): value is WorkspaceFile[] {
  if (!Array.isArray(value) || value.length > maxFiles) return false;
  const paths = new Set<string>();
  let total = 0;
  for (const item of value) {
    if (!record(item) || Object.keys(item).length !== 2 || !validWorkspacePath(item.path) || !bytesValue(item.data)) return false;
    if (paths.has(item.path)) return false;
    paths.add(item.path);
    total += item.data.byteLength;
    if (total > maxBytes) return false;
  }
  for (const path of paths) {
    const parts = path.split("/");
    for (let depth = 1; depth < parts.length; depth++) if (paths.has(parts.slice(0, depth).join("/"))) return false;
  }
  return true;
}
export type ExecuteRequest = {
  runId: string;
  code: string;
  /** Present only for the Playground; a Run without it touches no files and returns none. */
  files?: WorkspaceFile[];
  stdin?: string;
  interactive?: boolean;
  followUp?: string;
  /** Optional, so an older runner ignores it and a newer one runs without it. */
  chartColors?: ChartColors;
  timeoutMs: number;
};
/**
 * Chart colours the app reads from its own design tokens (src/app/globals.css),
 * so a chart matches the page's theme. Only hex values pass: they reach Python.
 */
export type ChartColors = { ground: string; ink: string; muted: string; grid: string; series: string[] };
export const MAX_CHART_SERIES = 8;
const HEX_COLOUR = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const CHART_COLOUR_KEYS = ["ground", "ink", "muted", "grid", "series"];
const hexColour = (value: unknown): value is string => typeof value === "string" && HEX_COLOUR.test(value);
export function validChartColors(value: unknown): value is ChartColors {
  if (!record(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== CHART_COLOUR_KEYS.length || !keys.every((key) => CHART_COLOUR_KEYS.includes(key))) return false;
  const series = value.series;
  return hexColour(value.ground) && hexColour(value.ink) && hexColour(value.muted) && hexColour(value.grid) &&
    Array.isArray(series) && series.length > 0 && series.length <= MAX_CHART_SERIES && series.every(hexColour);
}
/**
 * Python that styles Matplotlib with validated colours. The runtime runs it once
 * after its chart setup (which binds `_pq_mpl`) and before learner code, so a
 * learner's own style calls still win.
 */
export function chartStyleSource(colors: ChartColors): string {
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
export type ExecuteResponse = {
  runId: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  cancelled?: boolean;
  inputUnavailable?: boolean;
  /** Base64 PNG charts from plt.show(), at most MAX_IMAGES. */
  images?: string[];
  /** Files the program created or changed in its working folder (workspace Runs only). */
  files?: WorkspaceFile[];
  /** Paths of workspace files the program deleted. */
  removed?: string[];
  /** Changed files left out because they passed MAX_RETURNED_FILES or MAX_RETURNED_BYTES. */
  filesDropped?: number;
};
export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export function boundedString(value: unknown, maxBytes: number): value is string {
  return typeof value === "string" && value.length <= maxBytes && new TextEncoder().encode(value).byteLength <= maxBytes;
}
export function validId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9-]{36}$/.test(value);
}
export function validRequest(value: unknown): value is ExecuteRequest {
  if (!record(value) || !validId(value.runId) || !boundedString(value.code, MAX_CODE_BYTES)) return false;
  if (!Number.isInteger(value.timeoutMs) || Number(value.timeoutMs) < 100 || Number(value.timeoutMs) > MAX_TIMEOUT_MS) return false;
  if (value.stdin !== undefined && !boundedString(value.stdin, MAX_STDIN_BYTES)) return false;
  if (value.followUp !== undefined && !boundedString(value.followUp, MAX_CODE_BYTES)) return false;
  if (value.interactive !== undefined && typeof value.interactive !== "boolean") return false;
  if (value.chartColors !== undefined && !validChartColors(value.chartColors)) return false;
  if (value.files !== undefined && !validWorkspaceFiles(value.files)) return false;
  if (value.answers !== undefined) return false; // Reject legacy replay requests.
  return true;
}
export function validResponse(value: unknown): value is ExecuteResponse {
  if (!record(value) || !validId(value.runId) || !boundedString(value.stdout, MAX_OUTPUT_BYTES) || !boundedString(value.stderr, MAX_OUTPUT_BYTES)) return false;
  if (![0, 1, 124, 130].includes(Number(value.exitCode)) || typeof value.exitCode !== "number" || typeof value.timedOut !== "boolean") return false;
  if (value.cancelled !== undefined && typeof value.cancelled !== "boolean") return false;
  if (value.needsInput !== undefined) return false; // Input is a non-final protocol event.
  if (value.inputUnavailable !== undefined && typeof value.inputUnavailable !== "boolean") return false;
  if (value.images !== undefined && (!Array.isArray(value.images) || value.images.length === 0 || value.images.length > MAX_IMAGES || !value.images.every(validImage))) return false;
  if (value.files !== undefined && !validWorkspaceFiles(value.files, MAX_RETURNED_FILES, MAX_RETURNED_BYTES)) return false;
  if (value.removed !== undefined && (!Array.isArray(value.removed) || value.removed.length > MAX_WORKSPACE_FILES || !value.removed.every(validWorkspacePath))) return false;
  if (value.filesDropped !== undefined && (!Number.isInteger(value.filesDropped) || Number(value.filesDropped) < 1 || Number(value.filesDropped) > 10000)) return false;
  return true;
}
/** Reject insecure, same-origin and credential-bearing runner URLs before loading any content. */
export function runnerUrl(configured: string | undefined, appOrigin: string): URL {
  if (!configured) throw new Error("The isolated Python runner is not configured.");
  const url = new URL(configured);
  const app = new URL(appOrigin);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && ["localhost", "127.0.0.1", "[::1]"].includes(app.hostname);
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.origin === app.origin || url.username || url.password || url.search || url.hash || url.pathname !== "/python-runner.html") {
    throw new Error("Python requires a separate HTTPS execution origin and /python-runner.html URL.");
  }
  return url;
}
