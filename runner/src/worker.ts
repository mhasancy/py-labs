type Environment = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  RUNNER_ALLOWED_ORIGINS: string;
};
const escapeAttribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const runnerWorker = {
  async fetch(request: Request, env: Environment): Promise<Response> {
    const url = new URL(request.url);
    let origins: string[];
    try {
      origins = env.RUNNER_ALLOWED_ORIGINS.split(",").map((origin) => origin.trim());
      if (!origins.length || origins.some((origin) => {
        const parsed = new URL(origin);
        return parsed.origin !== origin || parsed.origin === url.origin || (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname)));
      })) throw new Error("Invalid configuration");
    } catch { return new Response("Runner origin allowlist is not configured", { status: 503 }); }
    const runtime = url.pathname === "/runtime.mjs";
    const headers = new Headers({
      "Content-Security-Policy": ["default-src 'none'", "base-uri 'none'", "form-action 'none'", `frame-ancestors ${origins.join(" ")}`, `script-src 'self' 'wasm-unsafe-eval'`, "style-src 'self'", runtime ? `connect-src ${url.origin}/pyodide/v314.0.5/` : "connect-src 'none'", runtime ? "worker-src 'none'" : "worker-src 'self'", "object-src 'none'"].join("; "),
      "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
      "Cross-Origin-Resource-Policy": "same-origin", "Cache-Control": "no-store", "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
      // Origin-key this runner origin so Chromium places the runner document and
      // its interpreter Workers in a separate process from the same-site app.
      // Runaway CPU or memory growth then destroys only the disposable runner
      // process; the app's main thread and its watchdogs stay responsive.
      "Origin-Agent-Cluster": "?1",
    });
    if (!["GET", "HEAD"].includes(request.method) || url.search) return new Response(null, { status: 400, headers });
    if (url.pathname === "/python-runner.html") {
      headers.set("Content-Type", "text/html; charset=utf-8");
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="allowed-origins" content="${escapeAttribute(JSON.stringify(origins))}"><title>Isolated Python runner</title><script type="module" src="/frame.mjs"></script></head><body></body></html>`;
      return new Response(request.method === "HEAD" ? null : html, { headers });
    }
    const stdlib = url.pathname === "/pyodide/v314.0.5/stdlib";
    if (!stdlib && !/^\/(?:frame|protocol|runtime|output-buffer)\.mjs$/.test(url.pathname) && !/^\/pyodide\/v314\.0\.5\/(?:pyodide\.mjs|pyodide\.asm\.mjs|pyodide\.asm\.wasm|python_stdlib\.zip|pyodide-lock\.json|numpy-2\.4\.6-cp314-cp314-pyemscripten_2026_0_wasm32\.whl|matplotlib-3\.10\.8-cp314-cp314-pyemscripten_2026_0_wasm32\.whl|contourpy-1\.3\.3-cp314-cp314-pyemscripten_2026_0_wasm32\.whl|cycler-0\.12\.1-py3-none-any\.whl|fonttools-4\.62\.1-py3-none-any\.whl|kiwisolver-1\.5\.0-cp314-cp314-pyemscripten_2026_0_wasm32\.whl|packaging-26\.1-py3-none-any\.whl|pillow-12\.2\.0-cp314-cp314-pyemscripten_2026_0_wasm32\.whl|pyparsing-3\.3\.2-py3-none-any\.whl|python_dateutil-2\.9\.0\.post0-py2\.py3-none-any\.whl|pytz-2026\.1\.post1-py2\.py3-none-any\.whl|six-1\.17\.0-py2\.py3-none-any\.whl)$/.test(url.pathname)) return new Response(null, { status: 404, headers });
    // Resolve internally: an HTTP redirect would expose the ZIP URL again.
    // Retain the legacy path for already-open clients during a coordinated rollout.
    let assetRequest = request;
    if (stdlib) {
      const assetUrl = new URL(request.url);
      assetUrl.pathname = "/pyodide/v314.0.5/python_stdlib.zip";
      assetRequest = new Request(assetUrl, request);
    }
    const asset = await env.ASSETS.fetch(assetRequest);
    if (!asset.ok) return new Response("Runner asset missing. Run runner:assets and runner:build.", { status: 503, headers });
    headers.set("Content-Type", stdlib ? "application/vnd.pylabs.python-stdlib" : asset.headers.get("Content-Type") ?? "application/octet-stream");
    if (stdlib) headers.set("Content-Disposition", "inline");
    if (url.pathname.startsWith("/pyodide/")) headers.set("Cache-Control", "public, max-age=31536000, immutable");
    return new Response(request.method === "HEAD" ? null : asset.body, { status: asset.status, headers });
  },
};
export default runnerWorker;
