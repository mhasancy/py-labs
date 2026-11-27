import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { cachedCurriculumResponse, cacheConfig, getCacheHeaders } from "@/lib/cache-strategy";
vi.mock("server-only", () => ({}));
import { curriculumVersion, getPublicCurriculum, isCurriculumVersion, sanitizeCurriculum } from "@/lib/public-curriculum";
import { curriculumPurgeUrls, invalidateCurriculumCache } from "@/lib/cache-invalidation";
import type { Module } from "@/content";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("response cache isolation", () => {
  it("keeps private and generic API responses uncacheable regardless of requested age", () => {
    for (const tier of ["private", "no-store"] as const) {
      expect(getCacheHeaders(tier, { maxAge: 300 })).toEqual({ "Cache-Control": "private, no-store, max-age=0" });
    }
    expect(cacheConfig.userContent.tier).toBe("no-store");
    expect(cacheConfig.apiResponses.tier).toBe("no-store");
  });
  it("sets bounded immutable public and short manifest policies", () => {
    expect(getCacheHeaders("public", { ...cacheConfig.curriculum, immutable: true })["Cache-Control"])
      .toBe("public, max-age=31536000, immutable, stale-while-revalidate=86400");
    expect(getCacheHeaders("public")["Cache-Control"]).toBe("public, max-age=60");
    expect(getCacheHeaders("public", cacheConfig.curriculumManifest)["Cache-Control"]).toBe("public, max-age=60, stale-while-revalidate=60");
    for (const maxAge of [-1, NaN, Infinity, 1.5, 31_536_001]) expect(() => getCacheHeaders("public", { maxAge })).toThrow();
    expect(() => getCacheHeaders("public", { maxAge: 0, immutable: true })).toThrow();
  });
  it("uses a cookie-free edge key and the immutable response without needing a database", async () => {
    const match = vi.fn().mockResolvedValue(undefined);
    const put = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("caches", { default: { match, put } });
    const headers = getCacheHeaders("public", { maxAge: 60 });
    const response = await cachedCurriculumResponse("https://app.example/api/curriculum/hash", "catalog", headers);
    expect(await response.text()).toBe("catalog");
    expect(match.mock.calls[0][0].headers.get("cookie")).toBeNull();
    expect(await put.mock.calls[0][1].text()).toBe("catalog");
    match.mockResolvedValue(new Response("cached", { headers }));
    expect(await (await cachedCurriculumResponse("https://app.example/api/curriculum/hash", "catalog", headers)).text()).toBe("cached");
    expect(put).toHaveBeenCalledTimes(1);
  });
  it("serves safe content when edge caching is absent or unavailable", async () => {
    vi.stubGlobal("caches", undefined);
    expect(await (await cachedCurriculumResponse("https://app.example/catalog", "body", {})).text()).toBe("body");
    vi.stubGlobal("caches", { default: { match: vi.fn().mockRejectedValue(new Error("cache unavailable")), put: vi.fn().mockRejectedValue(new Error("full")) } });
    expect(await (await cachedCurriculumResponse("https://app.example/catalog", "body", {})).text()).toBe("body");
  });
});

describe("public curriculum projection", () => {
  it("drops keys, explanations, tests, solutions and arbitrary future fields", () => {
    const courseModule = { id: "m1", title: "Module", blurb: "Topics", secret: "hidden", lessons: [{
      id: "l1", title: "Lesson", summary: "Summary", minutes: 10, blocks: [],
      quiz: [{ id: "q1", answer: 2, explain: "secret answer" }],
      exercise: { solution: "secret solution", tests: "secret tests" },
    }] } as unknown as Module;
    expect(sanitizeCurriculum([courseModule])).toEqual({ schemaVersion: 1, modules: [{ id: "m1", title: "Module", blurb: "Topics", lessons: [{ id: "l1", title: "Lesson", summary: "Summary", minutes: 10 }] }] });
  });
  it("uses a deterministic body hash and isolates changed versions", async () => {
    const version = await curriculumVersion("catalog-v1");
    expect(isCurriculumVersion(version)).toBe(true);
    expect(await curriculumVersion("catalog-v1")).toBe(version);
    expect(await curriculumVersion("catalog-v2")).not.toBe(version);
    for (const invalid of ["latest", "SHA256-" + "a".repeat(64), "sha256-../private", "sha256-" + "A".repeat(64), "sha256-" + "a".repeat(63)]) expect(isCurriculumVersion(invalid)).toBe(false);
    const first = await getPublicCurriculum();
    expect(await getPublicCurriculum()).toBe(first);
    expect(await curriculumVersion(first.body)).toBe(first.version);
    expect(first.body).not.toMatch(/"(?:answer|explain|quiz|tests|solution|exercise)":/);
  });
});

describe("operator-only selective purge", () => {
  const version = "sha256-" + "a".repeat(64);
  const config = { appUrl: "https://app.example", zoneId: "a".repeat(32), apiToken: "test_only_" + "x".repeat(32) };
  it("constructs exactly two canonical URLs and rejects URL/credential injection", async () => {
    expect(curriculumPurgeUrls(version, config.appUrl)).toEqual([`https://app.example/api/curriculum/${version}`, "https://app.example/api/curriculum/latest"]);
    for (const origin of ["http://app.example", "https://user:pass@app.example", "https://app.example/path", "https://app.example?token=x", "https://app.example#x", "invalid"]) expect(() => curriculumPurgeUrls(version, origin)).toThrow();
    expect(() => curriculumPurgeUrls("../admin", config.appUrl)).toThrow();
    await expect(invalidateCurriculumCache(version, { ...config, zoneId: "../zone" })).rejects.toThrow("credentials");
    await expect(invalidateCurriculumCache(version, { ...config, apiToken: "token\r\ninjection" })).rejects.toThrow("credentials");
  });
  it("uses the fixed Cloudflare HTTPS endpoint, a bounded request and no redirects", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true }));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "info").mockImplementation(() => {});
    await invalidateCurriculumCache(version, config);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://api.cloudflare.com/client/v4/zones/${config.zoneId}/purge_cache`);
    expect(init.redirect).toBe("error");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(init.body)).toEqual({ files: curriculumPurgeUrls(version, config.appUrl) });
  });
  it.each([new Response("provider secret", { status: 500 }), Response.json({ success: false }), Response.json(null), new Response("not json")])("redacts rejected and malformed upstream responses", async response => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(invalidateCurriculumCache(version, config)).rejects.toThrow("Curriculum cache purge failed");
    expect(JSON.stringify(log.mock.calls)).not.toContain(config.apiToken);
    expect(JSON.stringify(log.mock.calls)).not.toContain("provider secret");
  });
  it("loads explicit operator environment and rejects missing configuration", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", config.appUrl);
    vi.stubEnv("CLOUDFLARE_CACHE_ZONE_ID", config.zoneId);
    vi.stubEnv("CLOUDFLARE_CACHE_PURGE_TOKEN", config.apiToken);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ success: true })));
    vi.spyOn(console, "info").mockImplementation(() => {});
    await invalidateCurriculumCache(version);
    vi.stubEnv("CLOUDFLARE_CACHE_PURGE_TOKEN", "");
    await expect(invalidateCurriculumCache(version)).rejects.toThrow("credentials");
  });
});
