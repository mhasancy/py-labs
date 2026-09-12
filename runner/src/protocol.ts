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
export type ExecuteRequest = {
  runId: string;
  code: string;
  stdin?: string;
  interactive?: boolean;
  followUp?: string;
  timeoutMs: number;
};
export type ExecuteResponse = {
  runId: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  cancelled?: boolean;
  inputUnavailable?: boolean;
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
  if (value.answers !== undefined) return false; // Reject legacy replay requests.
  return true;
}
export function validResponse(value: unknown): value is ExecuteResponse {
  if (!record(value) || !validId(value.runId) || !boundedString(value.stdout, MAX_OUTPUT_BYTES) || !boundedString(value.stderr, MAX_OUTPUT_BYTES)) return false;
  if (![0, 1, 124, 130].includes(Number(value.exitCode)) || typeof value.exitCode !== "number" || typeof value.timedOut !== "boolean") return false;
  if (value.cancelled !== undefined && typeof value.cancelled !== "boolean") return false;
  if (value.needsInput !== undefined) return false; // Input is a non-final protocol event.
  if (value.inputUnavailable !== undefined && typeof value.inputUnavailable !== "boolean") return false;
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
