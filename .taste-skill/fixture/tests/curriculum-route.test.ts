import { afterEach, describe, expect, it, vi } from "vite-plus/test";
vi.mock("server-only", () => ({}));
vi.mock("@/db/client", () => ({
  withDatabaseSession: async (callback: () => Promise<Response>) => callback(),
  getRequestDatabaseSession: () => undefined,
}));
import { GET as getCatalog } from "@/app/api/curriculum/[version]/route";
import { GET as getManifest } from "@/app/api/curriculum/latest/route";
import { getPublicCurriculum } from "@/lib/public-curriculum";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const context = (version: string) => ({ params: Promise.resolve({ version }) });

describe("public curriculum HTTP contract", () => {
  it("returns a cacheable discovery manifest without user-specific headers", async () => {
    const response = await getManifest(new Request("https://app.example/api/curriculum/latest", { headers: { Cookie: "session=must-not-leak", "x-d1-bookmark": "private-bookmark" } }));
    const { version } = await getPublicCurriculum();
    expect(await response.json()).toEqual({ version, url: `/api/curriculum/${version}` });
    expect(response.headers.get("Cache-Control")).toContain("public, max-age=60");
    for (const name of ["Set-Cookie", "X-D1-Bookmark", "X-Request-ID"]) expect(response.headers.get(name)).toBeNull();
  });
  it("rejects arbitrary queries, malformed versions and unavailable old hashes without caching errors", async () => {
    const malformed = await getCatalog(new Request("https://app.example/api/curriculum/invalid"), context("invalid"));
    expect(malformed.status).toBe(400);
    const { version } = await getPublicCurriculum();
    const query = await getCatalog(new Request(`https://app.example/api/curriculum/${version}?userId=1`), context(version));
    expect(query.status).toBe(400);
    const old = await getCatalog(new Request("https://app.example/api/curriculum/old"), context("sha256-" + "f".repeat(64)));
    expect(old.status).toBe(404);
    const manifestQuery = await getManifest(new Request("https://app.example/api/curriculum/latest?private=true"));
    expect(manifestQuery.status).toBe(400);
    for (const response of [malformed, query, old, manifestQuery]) expect(response.headers.get("Cache-Control")).toContain("private, no-store");
  });
  it("returns the exact hash-addressed safe catalog with ETag and a body-free304", async () => {
    const { body, version } = await getPublicCurriculum();
    const url = `https://app.example/api/curriculum/${version}`;
    const response = await getCatalog(new Request(url), context(version));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(body);
    expect(response.headers.get("ETag")).toBe(`"${version}"`);
    expect(response.headers.get("Cache-Control")).toContain("immutable");
    const unchanged = await getCatalog(new Request(url, { headers: { "If-None-Match": `"${version}"` } }), context(version));
    expect(unchanged.status).toBe(304);
    expect(await unchanged.text()).toBe("");
    const weak = await getCatalog(new Request(url, { headers: { "If-None-Match": `W/"${version}"` } }), context(version));
    expect(weak.status).toBe(200);
  });
  it("contains unexpected failures and never returns a cacheable error or raw exception", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const params: Promise<{ version: string }> = Promise.reject(new Error("sensitive backend details"));
    const catalog = await getCatalog(new Request("https://app.example/api/curriculum/x"), { params });
    expect(catalog.status).toBe(503);
    expect(await catalog.text()).not.toContain("sensitive");
    // Native requests always have valid URLs; this exercises failure containment
    // at the framework boundary rather than swallowing an implementation error.
    const badRequest = { url: "invalid", headers: new Headers(), method: "GET" } as Request;
    const manifest = await getManifest(badRequest);
    expect(manifest.status).toBe(503);
    expect(manifest.headers.get("Cache-Control")).toContain("no-store");
  });
});
