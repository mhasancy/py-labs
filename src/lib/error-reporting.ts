/** Shared, dependency-free redaction boundary. Never add raw Error/Request fields. */
export const CLIENT_ERROR_EVENTS = ["client_runtime", "client_rejection", "error_boundary", "runner_initialization"] as const;
export type ClientErrorEvent = typeof CLIENT_ERROR_EVENTS[number];
export type ClientErrorReport = { event: ClientErrorEvent; release: string; digest?: string };
export function safeDigest(value: unknown): string | undefined {
  return typeof value === "string" && /^[a-f0-9-]{6,64}$/i.test(value) ? value : undefined;
}
export function safeRelease(value: unknown): string {
  return typeof value === "string" && /^v?\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[a-f0-9]{7,40})?$/.test(value) ? value : "unknown";
}
/** Coarse route classes avoid private slugs, certificate IDs, usernames and query strings. */
export function routeClass(routePattern: unknown): string {
  if (typeof routePattern !== "string") return "unknown";
  const path = routePattern.split("?")[0].replace(/^\/app\//, "/");
  if (/^\/(api\/auth|signin|signup|forgot|account)(\/|$)/.test(path)) return "auth";
  if (/^\/admin(\/|$)/.test(path)) return "admin";
  if (/^\/(api\/files|files|playground)(\/|$)/.test(path)) return "storage";
  if (/^\/(api\/certificate|certificates?)(\/|$)|^\/quizzes\//.test(path)) return "assessment";
  if (/^\/(learn|courses?|labs|review|dashboard)(\/|$)/.test(path)) return "learning";
  return path.startsWith("/api/") ? "api" : "page";
}
export function parseClientErrorReport(input: unknown): ClientErrorReport | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  if (Object.keys(value).some((key) => !["event", "release", "digest"].includes(key))) return null;
  if (!CLIENT_ERROR_EVENTS.some((event) => event === value.event)) return null;
  const release = safeRelease(value.release);
  if (release === "unknown" || (value.digest !== undefined && !safeDigest(value.digest))) return null;
  return { event: value.event as ClientErrorEvent, release, ...(value.digest ? { digest: safeDigest(value.digest) } : {}) };
}
export function serverErrorFields(error: unknown, request: { method: string }, context: { routePath: string; routeType: string }, release: string): Record<string, string> {
  const digest = error && typeof error === "object" && "digest" in error ? safeDigest(error.digest) : undefined;
  return {
    release: safeRelease(release),
    route: routeClass(context.routePath),
    routeType: ["render", "route", "action", "proxy"].includes(context.routeType) ? context.routeType : "unknown",
    method: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].includes(request.method) ? request.method : "OTHER",
    ...(digest ? { digest } : {}),
  };
}
