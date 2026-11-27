import "server-only";
import { isCurriculumVersion } from "@/lib/public-curriculum";
import { logEvent } from "@/lib/observability";

type PurgeConfig = { appUrl: string; zoneId: string; apiToken: string };

export function curriculumPurgeUrls(version: string, appUrl: string): string[] {
  if (!isCurriculumVersion(version)) throw new Error("Invalid curriculum version");
  const origin = new URL(appUrl);
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("Cache purge requires an exact HTTPS application origin");
  }
  return [`${origin.origin}/api/curriculum/${version}`, `${origin.origin}/api/curriculum/latest`];
}

/** Operator-only helper: no public route exposes a purge token or arbitrary URL. */
export async function invalidateCurriculumCache(version: string, supplied?: PurgeConfig): Promise<void> {
  const config = supplied ?? {
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "",
    zoneId: process.env.CLOUDFLARE_CACHE_ZONE_ID ?? "",
    apiToken: process.env.CLOUDFLARE_CACHE_PURGE_TOKEN ?? "",
  };
  const files = curriculumPurgeUrls(version, config.appUrl);
  if (!/^[a-f0-9]{32}$/.test(config.zoneId) || !/^[A-Za-z0-9_-]{32,256}$/.test(config.apiToken)) {
    throw new Error("Cache purge credentials are not configured");
  }
  try {
    const response = await fetch(`https://api.cloudflare.com/client/v4/zones/${config.zoneId}/purge_cache`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${config.apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ files }),
    });
    if (!response.ok) throw new Error("Cache purge was rejected");
    const result: unknown = await response.json();
    if (!result || typeof result !== "object" || !("success" in result) || result.success !== true) {
      throw new Error("Cache purge was not acknowledged");
    }
    logEvent("cache.curriculum_purged", { count: files.length });
  } catch {
    logEvent("cache.curriculum_purge_failed", { component: "cache" }, "error");
    throw new Error("Curriculum cache purge failed; retry through the operator runbook");
  }
}
