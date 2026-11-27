import { cacheConfig, getCacheHeaders, cachedCurriculumResponse } from "@/lib/cache-strategy";
import { withApiContext } from "@/lib/api-context";
import { getPublicCurriculum, isCurriculumVersion } from "@/lib/public-curriculum";
import { logEvent } from "@/lib/observability";

export const dynamic = "force-dynamic";

/** Cookie-free catalog only; assessment/learner data can never enter this response. */
export const GET = withApiContext("/api/curriculum/[version]", async function GET(request: Request, context: { params: Promise<{ version: string }> }) {
  try {
    const { version } = await context.params;
    if (new URL(request.url).search || !isCurriculumVersion(version)) {
      return Response.json({ error: "Invalid curriculum version" }, { status: 400, headers: getCacheHeaders("no-store") });
    }
    const current = await getPublicCurriculum();
    if (current.version !== version) {
      return Response.json({ error: "Curriculum version is unavailable; fetch /api/curriculum/latest" }, { status: 404, headers: getCacheHeaders("no-store") });
    }
    const headers = {
      ...getCacheHeaders("public", { ...cacheConfig.curriculum, immutable: true }),
      "Content-Type": "application/json; charset=utf-8", ETag: `"${current.version}"`,
    };
    // Bound comparison work; a weak validator or wildcard is not needed for this API.
    if (request.headers.get("if-none-match") === headers.ETag) return new Response(null, { status: 304, headers });
    return await cachedCurriculumResponse(new URL(`/api/curriculum/${version}`, request.url).href, current.body, headers);
  } catch {
    logEvent("cache.curriculum_response_failed", { component: "curriculum" }, "error");
    return Response.json({ error: "Curriculum is temporarily unavailable" }, { status: 503, headers: getCacheHeaders("no-store") });
  }
}, { publicCache: true });
