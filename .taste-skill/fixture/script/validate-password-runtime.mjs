import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const remote = process.argv.indexOf("--url");
let runtime;
try {
  let response;
  if (remote !== -1) {
    const endpoint = process.argv[remote + 1];
    if (!endpoint || !endpoint.startsWith("https://") || !process.env.PROBE_TOKEN) throw new Error("Use --url https://your-probe.workers.dev with PROBE_TOKEN set");
    response = await fetch(endpoint, { headers: { authorization: `Bearer ${process.env.PROBE_TOKEN}` }, signal: AbortSignal.timeout(30000), redirect: "error" });
  } else {
    // Use Wrangler's locked Miniflare/workerd dependency directly: no deployment,
    // telemetry, account authentication, DB binding or network daemon is needed.
    const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
    const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare");
    const { transform } = fromWrangler("esbuild");
    const source = await readFile(new URL("./pbkdf2-probe/worker.ts", import.meta.url), "utf8");
    const { code } = await transform(source, { loader: "ts", format: "esm", target: "es2022" });
    runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, script: code, compatibilityDate: "2026-09-02", bindings: { PROBE_LOCAL_ONLY: "true" } }));
    response = await runtime.dispatchFetch("http://localhost/");
  }
  if (!response.ok) throw new Error(`Probe returned HTTP ${response.status}`);
  const result = await response.json();
  if (!result.selectedIterations || result.selectedIterations < 100000) throw new Error("No acceptable work factor supported");
  console.log(JSON.stringify({ ...result, hosted: remote !== -1, testedAt: new Date().toISOString() }, null, 2));
  console.log(`PBKDF2_ITERATIONS=${result.selectedIterations}\nPBKDF2_VALIDATED_ITERATIONS=${result.selectedIterations}`);
  if (remote === -1) console.log("Local capability evidence only. Repeat on a temporary hosted probe and measure auth CPU under staging load.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Runtime probe failed");
  process.exitCode = 1;
} finally {
  await runtime?.dispose();
}
