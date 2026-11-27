/** Disposable operator-only capability probe. Never bind the application DB/R2. */
const worker = {
  async fetch(request: Request, env: { PROBE_TOKEN?: string; PROBE_LOCAL_ONLY?: string }): Promise<Response> {
    const hostname = new URL(request.url).hostname;
    const local = env.PROBE_LOCAL_ONLY === "true" && (hostname === "localhost" || hostname === "127.0.0.1");
    if (!local && (!env.PROBE_TOKEN || request.headers.get("authorization") !== `Bearer ${env.PROBE_TOKEN}`)) return new Response("Forbidden", { status: 403 });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("public-probe-input"), "PBKDF2", false, ["deriveBits"]);
    const results: Array<{ iterations: number; supported: boolean; elapsedMs: number }> = [];
    for (const iterations of [600_000, 100_000]) {
      const start = performance.now();
      try {
        const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new Uint8Array(16), iterations }, key, 256);
        results.push({ iterations, supported: bits.byteLength === 32, elapsedMs: performance.now() - start });
      } catch {
        results.push({ iterations, supported: false, elapsedMs: performance.now() - start });
      }
    }
    return Response.json({ runtime: "workerd", results, selectedIterations: results.find((r) => r.supported)?.iterations ?? null }, { headers: { "cache-control": "no-store" } });
  },
};

export default worker;
