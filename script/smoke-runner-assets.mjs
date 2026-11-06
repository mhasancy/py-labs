/** Exercise the actual pinned local workerd ASSETS binding; no remote resources. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "@typescript/typescript6";

const require = createRequire(import.meta.url);
const fromWrangler = createRequire(require.resolve("wrangler/package.json"));
const { Miniflare, convertV4MiniflareOptions } = fromWrangler("miniflare");
const script = ts.transpileModule(await readFile("runner/src/worker.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const manifest = JSON.parse(await readFile("runner/pyodide-manifest.json", "utf8"));
const origin = "http://127.0.0.1:8788";
const directory = `/pyodide/v${manifest.version}/`;
const runtime = new Miniflare(convertV4MiniflareOptions({
  cf: false, logRequests: false,
  workers: [{
    name: "runner-assets-smoke", modules: true, script, compatibilityDate: "2026-09-02", unsafeRegisterWorker: false,
    assets: { directory: resolve("runner/public"), binding: "ASSETS", routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: true } },
    bindings: { RUNNER_ALLOWED_ORIGINS: "http://127.0.0.1:3000" },
  }],
}));
const checks = [];
try {
  for (const [name, expected] of Object.entries(manifest.files)) {
    const path = directory + (name === "python_stdlib.zip" ? "stdlib" : name);
    const response = await runtime.dispatchFetch(origin + path, { headers: { "accept-encoding": "gzip, deflate, br" } });
    assert.equal(response.status, 200, `Asset failed: ${name}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.length, expected.bytes, `Wrong size: ${name}`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expected.sha256, `Wrong bytes: ${name}`);
    if (name === "python_stdlib.zip") {
      assert.equal(response.headers.get("content-type"), "application/vnd.pylabs.python-stdlib");
      assert.equal(response.headers.get("content-disposition"), "inline");
      assert.equal(response.headers.get("location"), null);
    } else if (name.endsWith(".mjs")) assert.match(response.headers.get("content-type"), /javascript/);
    else if (name.endsWith(".wasm")) assert.equal(response.headers.get("content-type"), "application/wasm");
    checks.push({ path, status: "pass", bytes: bytes.length, sha256: expected.sha256, contentType: response.headers.get("content-type") });
  }
  const head = await runtime.dispatchFetch(origin + directory + "stdlib", { method: "HEAD" });
  assert.equal(head.status, 200); assert.equal(await head.text(), "");
  assert.equal(head.headers.get("content-disposition"), "inline");
  checks.push({ check: "native HEAD has inline disposition and no body", status: "pass" });
  const denied = await runtime.dispatchFetch(origin + directory + "stdlib?url=external");
  assert.equal(denied.status, 400);
  checks.push({ check: "query channels remain rejected", status: "pass" });

  // This is a real pinned Pyodide interpreter, not a browser substitute. Node
  // imports the verified modules/WASM locally; its standard-library request
  // goes over HTTP to the live native Worker and extensionless ASSETS route.
  const localAssets = resolve("runner/public", `pyodide/v${manifest.version}`);
  const { loadPyodide } = await import(pathToFileURL(resolve(localAssets, "pyodide.mjs")).href);
  const stdLibURL = new URL(directory + "stdlib", await runtime.ready).href;
  const stdout = [];
  const stderr = [];
  let startupTimer;
  const python = await Promise.race([
    loadPyodide({ indexURL: localAssets, stdLibURL, stdout: (text) => stdout.push(text), stderr: (text) => stderr.push(text) }),
    new Promise((_, reject) => { startupTimer = setTimeout(() => reject(new Error("Pinned Node Pyodide startup exceeded 30 seconds")), 30000); }),
  ]).finally(() => clearTimeout(startupTimer));
  assert.equal(python.version, manifest.version);
  const result = JSON.parse(python.runPython(
    'import json, math, sys\nprint("Pinned loader ready")\njson.dumps({"sqrt": math.sqrt(81), "pythonVersion": list(sys.version_info[:2])})',
  ));
  assert.deepEqual(result, { sqrt: 9, pythonVersion: [3, 14] });
  assert.deepEqual(stdout, ["Pinned loader ready"]);
  assert.deepEqual(stderr, []);
  const loader = {
    check: "pinned Pyodide accepts stdLibURL alias and executes Python standard-library imports",
    status: "pass", runtime: `Node ${process.version} with Pyodide ${python.version}`,
    moduleAndWasmSource: "manifest-verified local files",
    standardLibrarySource: "live native Miniflare/workerd HTTP ASSETS extensionless alias",
    standardLibraryPath: directory + "stdlib", stdout, result,
    scope: "Node loader integration only; does not verify browser CSP, iframe lifecycle, Windows, or download-manager interception",
  };
  const report = { release: JSON.parse(await readFile("package.json", "utf8")).version, runtime: "pinned local Miniflare/workerd ASSETS", hosted: false, browserTest: false, idmTest: false, checks, loader };
  await mkdir("docs/evidence", { recursive: true });
  const releaseSlug = `v${report.release.replaceAll(".", "")}`;
  await writeFile(`docs/evidence/${releaseSlug}-runner-assets.json`, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
} finally { await runtime.dispose(); }
