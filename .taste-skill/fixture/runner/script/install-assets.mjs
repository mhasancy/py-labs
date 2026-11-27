import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, rename, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("pyodide-manifest.json", root), "utf8"));
if (manifest.version !== "314.0.5" || manifest.baseUrl !== "https://cdn.jsdelivr.net/pyodide/v314.0.5/full/") throw new Error("Unexpected runtime manifest");
const destination = new URL(`public/pyodide/v${manifest.version}/`, root);
await mkdir(destination, { recursive: true });
for (const [name, expected] of Object.entries(manifest.files)) {
  if (!/^[a-z0-9_.-]+$/.test(name) || !/^[a-f0-9]{64}$/.test(expected.sha256)) throw new Error("Invalid manifest entry");
  const target = new URL(name, destination);
  const valid = (bytes) => bytes.length === expected.bytes && createHash("sha256").update(bytes).digest("hex") === expected.sha256;
  const existing = await readFile(target).catch(() => null);
  if (existing && valid(existing)) { console.log(`Verified ${name}`); continue; }
  const response = await fetch(manifest.baseUrl + name, { signal: AbortSignal.timeout(90000), redirect: "error" });
  if (!response.ok) throw new Error(`Runtime download failed: ${name} (${response.status})`);
  const reader = response.body.getReader();
  const chunks = [];
  let count = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    count += value.length;
    if (count > expected.bytes) { await reader.cancel(); throw new Error(`Oversized runtime asset: ${name}`); }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  if (!valid(bytes)) throw new Error(`Runtime integrity verification failed: ${name}`);
  const temporary = new URL(`${name}.partial`, destination);
  try { await writeFile(temporary, bytes); await rename(temporary, target); }
  finally { await rm(temporary, { force: true }); }
  console.log(`Installed and verified ${name} (${bytes.length} bytes)`);
}
