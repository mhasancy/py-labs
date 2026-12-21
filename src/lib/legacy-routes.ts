/**
 * Old URLs (before the section-first paths of 2026-12-07) answer with a 308
 * from a small route handler in their old folder. A handler costs nothing
 * until an old URL is requested, unlike a long `next.config` redirect list,
 * which is matched on every request. The query string is kept; the target is
 * always the final URL, never a second redirect. In production the Worker
 * entry answers these addresses first, before OpenNext loads
 * (src/lib/edge-paths.ts, held equal to these handlers by tests/edge-paths.test.ts);
 * the handlers still answer under `next dev` and for what the Worker declines.
 */
import "server-only";

export type LegacyParams<K extends string> = { params: Promise<Record<K, string>> };

/** A permanent redirect to `path` on this origin, keeping the request's query string. */
export function legacyRedirect(request: Request, path: string): Response {
  const search = new URL(request.url).search;
  return new Response(null, { status: 308, headers: { Location: `${path}${search}` } });
}

/**
 * A GET and HEAD pair for one old route. `target` maps the old route's params
 * to the new path (or to a section hub for an unknown id).
 */
export function legacyRoute<K extends string>(target: (params: Record<K, string>) => string) {
  async function handler(request: Request, context: LegacyParams<K>): Promise<Response> {
    return legacyRedirect(request, target(await context.params));
  }
  return { GET: handler, HEAD: handler };
}
