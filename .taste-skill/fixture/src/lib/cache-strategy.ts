/** Deliberate response policies. A private tier is never a shared-cache permission. */
export type CacheTier = "public" | "private" | "no-store";
export const cacheConfig = Object.freeze({
  curriculum: { tier: "public" as const, maxAge: 31_536_000, staleWhileRevalidate: 86_400 },
  curriculumManifest: { tier: "public" as const, maxAge: 60, staleWhileRevalidate: 60 },
  staticAssets: { tier: "public" as const, maxAge: 31_536_000, staleWhileRevalidate: 0 },
  userContent: { tier: "no-store" as const, maxAge: 0, staleWhileRevalidate: 0 },
  apiResponses: { tier: "no-store" as const, maxAge: 0, staleWhileRevalidate: 0 },
});

export function getCacheHeaders(
  tier: CacheTier,
  options: { maxAge?: number; staleWhileRevalidate?: number; immutable?: boolean } = {},
): Record<string, string> {
  if (tier !== "public") return { "Cache-Control": "private, no-store, max-age=0" };
  const maxAge = options.maxAge ?? 60;
  const stale = options.staleWhileRevalidate ?? 0;
  if (![maxAge, stale].every(value => Number.isSafeInteger(value) && value >= 0 && value <= 31_536_000)) {
    throw new Error("Cache duration is outside the allowed range");
  }
  if (options.immutable && maxAge === 0) throw new Error("Immutable content requires a positive cache duration");
  return {
    "Cache-Control": `public, max-age=${maxAge}${options.immutable ? ", immutable" : ""}${stale ? `, stale-while-revalidate=${stale}` : ""}`,
    "X-Content-Type-Options": "nosniff",
  };
}

/** Cloudflare's Cache API is per location. Standalone Node uses the same
 * response policy without pretending it has an edge cache. The only caller is
 * the public, content-addressed catalog after version validation. */
export async function cachedCurriculumResponse(url: string, body: string, headers: Record<string, string>): Promise<Response> {
  const cache = (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;
  const request = new Request(url, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(request);
      if (hit) return hit;
    } catch { /* Cache availability must not take down immutable public data. */ }
  }
  const response = new Response(body, { headers });
  if (cache) {
    try { await cache.put(request, response.clone()); }
    catch { /* The canonical, safe origin response is still usable. */ }
  }
  return response;
}
