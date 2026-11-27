import { afterEach, describe, expect, it, vi } from "vite-plus/test";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ scope: vi.fn(async (operation: () => Promise<Response>) => await operation()), session: vi.fn(), bookmark: vi.fn() }));
vi.mock("@/db/client", () => ({ withDatabaseSession: mocks.scope, getRequestDatabaseSession: mocks.session }));
import { withApiContext } from "@/lib/api-context";
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); mocks.session.mockReturnValue(undefined); });
describe("API request context", () => {
  it("keeps existing response bodies and adds generated correlation and fresh bookmark hints", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    mocks.bookmark.mockResolvedValue("version-123"); mocks.session.mockReturnValue({ getBookmark: mocks.bookmark });
    const handler = withApiContext("/api/example", async () => Response.json({ ok: true }));
    const response = await handler(new Request("https://mahadi.net/api/example", { headers: { "x-request-id": "forged", "x-d1-bookmark": "previous-1" } }));
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers.get("x-d1-bookmark")).toBe("version-123");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.scope).toHaveBeenCalledWith(expect.any(Function), "previous-1");
  });
  it("does not resolve a database or add per-request headers to public cache entries", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const handler = withApiContext("/api/curriculum/[version]", async () => Response.json({ modules: [] }, { headers: { "Cache-Control": "public, max-age=31536000, immutable", ETag: '"hash"' } }), { publicCache: true });
    const response = await handler(new Request("https://mahadi.net/api/curriculum/one", { headers: { "x-d1-bookmark": "bad" } }));
    expect(mocks.scope).not.toHaveBeenCalled(); expect(mocks.session).not.toHaveBeenCalled();
    expect(response.headers.get("x-request-id")).toBeNull(); expect(response.headers.get("x-d1-bookmark")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("etag")).toBe('"hash"');
  });
  it("keeps cheap liveness independent of a database", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    const handler = withApiContext("/api/health", async () => Response.json({ status: "ok" }), { database: false });
    expect((await handler(new Request("https://mahadi.net/api/health"))).status).toBe(200);
    expect(mocks.scope).not.toHaveBeenCalled();
  });
  it("does not replace a committed response when bookmark generation fails", async () => {
    vi.spyOn(console, "info").mockImplementation(() => undefined); const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.session.mockReturnValue({ getBookmark: async () => { throw new Error("secret SQL"); } });
    const handler = withApiContext("/api/example", async () => Response.json({ ok: true }, { status: 201 }));
    const response = await handler(new Request("https://mahadi.net/api/example"));
    expect(response.status).toBe(201); expect(response.headers.get("x-d1-bookmark")).toBeNull();
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret SQL");
  });
  it("preserves 4xx/5xx and never queries a bookmark on failures", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined); vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const status of [401, 503]) {
      const handler = withApiContext("/api/example", async () => new Response("Unavailable", { status }));
      expect((await handler(new Request("https://mahadi.net/api/example"))).status).toBe(status);
    }
    expect(mocks.session).not.toHaveBeenCalled();
  });
  it("rethrows framework redirects/errors without logging their sensitive payload", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = Object.assign(new Error("token=private"), { digest: "NEXT_REDIRECT;replace;/signin;307;" });
    const handler = withApiContext("/api/example", async () => { throw error; });
    await expect(handler(new Request("https://mahadi.net/api/example"))).rejects.toBe(error);
    expect(JSON.stringify(spy.mock.calls)).not.toContain("private");
  });
});
