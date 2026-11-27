import { cacheConfig, getCacheHeaders } from "@/lib/cache-strategy";
import { getPublicCurriculum } from "@/lib/public-curriculum";
import { logEvent } from "@/lib/observability";
import { withApiContext } from "@/lib/api-context";

export const dynamic = "force-dynamic";

export const GET = withApiContext("/api/curriculum/latest", async function GET(request: Request) {
  try {
    if (new URL(request.url).search) return Response.json({ error: "Query parameters are not supported" }, { status: 400, headers: getCacheHeaders("no-store") });
    const { version } = await getPublicCurriculum();
    return Response.json({ version, url: `/api/curriculum/${version}` }, {
      headers: getCacheHeaders("public", cacheConfig.curriculumManifest),
    });
  } catch {
    logEvent("cache.curriculum_manifest_failed", { component: "curriculum" }, "error");
    return Response.json({ error: "Curriculum is temporarily unavailable" }, { status: 503, headers: getCacheHeaders("no-store") });
  }
}, { publicCache: true });
