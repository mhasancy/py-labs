import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vite-plus/test";
import worker from "../runner/src/worker";

const origin = "https://runner.mahadi.net";
const resource = "/pyodide/v314.0.5/stdlib";
const archive = "/pyodide/v314.0.5/python_stdlib.zip";
const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]);

function environment() {
  return {
    RUNNER_ALLOWED_ORIGINS: "https://mahadi.net",
    ASSETS: { fetch: vi.fn(async (request: Request) => new Response(request.method === "HEAD" ? null : bytes, {
      headers: { "Content-Type": "application/zip", "Content-Disposition": "attachment; filename=python_stdlib.zip" },
    })) },
  };
}

describe("isolated standard-library resource", () => {
  it("returns unchanged bytes without redirect or a ZIP download filename", async () => {
    const env = environment();
    const response = await worker.fetch(new Request(origin + resource), env);
    expect(response.status).toBe(200);
    expect(env.ASSETS.fetch.mock.calls[0][0].url).toBe(origin + archive);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
    expect(response.headers.get("Content-Type")).toBe("application/vnd.pylabs.python-stdlib");
    expect(response.headers.get("Content-Disposition")).toBe("inline");
    expect(response.headers.get("Location")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("supports HEAD without emitting a body or changing the asset method", async () => {
    const env = environment();
    const response = await worker.fetch(new Request(origin + resource, { method: "HEAD" }), env);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
    expect(env.ASSETS.fetch.mock.calls[0][0].method).toBe("HEAD");
    expect(response.headers.get("Content-Disposition")).toBe("inline");
  });

  it("keeps the exact legacy path available to already-open clients", async () => {
    const env = environment();
    const response = await worker.fetch(new Request(origin + archive), env);
    expect(response.status).toBe(200);
    expect(env.ASSETS.fetch.mock.calls[0][0].url).toBe(origin + archive);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  it("rejects query channels, arbitrary paths and mutation methods before ASSETS", async () => {
    const env = environment();
    for (const path of [resource + "?url=https://outside.example/file", resource + "/other", "/pyodide/v314.0.5/package.whl"]) {
      expect((await worker.fetch(new Request(origin + path), env)).status).toBeGreaterThanOrEqual(400);
    }
    expect((await worker.fetch(new Request(origin + resource, { method: "POST", body: "ignored" }), env)).status).toBe(400);
    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  });

  it("serves exactly the pinned wheels in the manifest and no other package", async () => {
    const env = environment();
    const manifest = JSON.parse(readFileSync("runner/pyodide-manifest.json", "utf8")) as { files: Record<string, unknown> };
    const wheels = Object.keys(manifest.files).filter((name) => name.endsWith(".whl"));
    expect(wheels).toHaveLength(12);
    for (const name of wheels) {
      const wheel = `/pyodide/v314.0.5/${name}`;
      const response = await worker.fetch(new Request(origin + wheel), env);
      expect(response.status, name).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("public, max-age=31536000, immutable");
    }
    for (const other of ["/pyodide/v314.0.5/matplotlib-3.10.7-cp314-cp314-pyemscripten_2026_0_wasm32.whl", "/pyodide/v314.0.5/numpy-2.4.5-cp314-cp314-pyemscripten_2026_0_wasm32.whl", "/pyodide/v314.0.5/micropip-0.11.0-py3-none-any.whl", "/pyodide/v314.0.5/scipy-1.16.0-cp314-cp314-pyemscripten_2026_0_wasm32.whl"]) {
      expect((await worker.fetch(new Request(origin + other), env)).status).toBe(404);
    }
    expect(env.ASSETS.fetch).toHaveBeenCalledTimes(wheels.length);
  });

  it("keeps missing assets uncached and reports failure", async () => {
    const env = environment();
    env.ASSETS.fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));
    const response = await worker.fetch(new Request(origin + resource), env);
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toBeNull();
  });
});
