import "server-only";
import { getRequestDatabaseSession, withDatabaseSession } from "@/db/client";
import { createLogger, extractRequestContext, runWithLogContext } from "./logging";

export type ApiContextOptions = { publicCache?: boolean; database?: boolean };

/** Correlation and D1 consistency for real HTTP routes, without changing contracts. */
export function withApiContext<R extends Request, A extends unknown[]>(
  route: string,
  handler: (request: R, ...args: A) => Promise<Response>,
  options: ApiContextOptions = {},
): (request: R, ...args: A) => Promise<Response> {
  return async (request, ...args) => {
    const logContext = extractRequestContext(request, route);
    return await runWithLogContext(logContext, async () => {
      const logger = createLogger();
      const started = performance.now();
      try {
        const operation = async () => {
          const response = await handler(request, ...args);
          if (!options.publicCache) {
            response.headers.set("X-Request-ID", logContext.requestId);
            if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "private, no-store");
            // A bookmark is a consistency hint only. Never add it to public
            // cache entries or emit one older than a completed mutation.
            if (response.status < 400) {
              try {
                const bookmark = await getRequestDatabaseSession()?.getBookmark();
                if (bookmark) response.headers.set("X-D1-Bookmark", bookmark);
              } catch {
                // A failed optional hint must not discard an already committed
                // result or replace the endpoint's response with a new error.
                logger.warn("database.bookmark_unavailable", { component: "d1" });
              }
            }
          }
          logger[response.status >= 500 ? "error" : response.status >= 400 ? "warn" : "info"]("http.request", {
            status: response.status, durationMs: Math.round(performance.now() - started),
          });
          return response;
        };
        return options.publicCache || options.database === false
          ? await operation()
          : await withDatabaseSession(operation, request.headers.get("x-d1-bookmark") ?? undefined);
      } catch (error) {
        logger.error("http.request_failed", { code: "REQUEST_FAILED", durationMs: Math.round(performance.now() - started) });
        // Preserve Next redirect/notFound control-flow errors and its production
        // error boundary. Do not turn an auth redirect into a fabricated 503.
        throw error;
      }
    });
  };
}
