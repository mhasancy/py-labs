import { readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, relative, join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

type FileSize = { path: string; bytes: number };
function argument(flag: string, fallback: string): string {
  const index = process.argv.indexOf(flag);
  if (index < 0) return fallback;
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`Missing ${flag} value`);
  return value;
}
function inventory(directory: string, rejectSymlinks = false): FileSize[] {
  const root = resolve(directory);
  const result: FileSize[] = [];
  function visit(folder: string): void {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isSymbolicLink()) {
        if (rejectSymlinks) throw new Error("Deployable bundle contains an unexpected symlink");
        // OpenNext's traced dependency tree contains package aliases. Count
        // physical files once; Wrangler resolves aliases for the upload below.
        continue;
      }
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile()) result.push({ path: relative(root, path).replaceAll("\\", "/"), bytes: statSync(path).size });
    }
  }
  visit(root);
  return result.sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
}
function sum(files: FileSize[]): number { return files.reduce((total, file) => total + file.bytes, 0); }

// Cloudflare raised the actual uncompressed upload limit to 64 MiB on 2026-09-04.
// .open-next contains maps, static assets and build copies, so it is diagnostic;
// the deployable Wrangler output, excluding maps/README, is the enforced budget.
const bundleDirectory = argument("--bundle-dir", ".wrangler/bundle-analysis");
if (!process.argv.includes("--existing")) {
  const result = process.platform === "win32"
    ? spawnSync(`pnpm exec wrangler deploy --dry-run --env= --outdir ${bundleDirectory}`, { stdio: "inherit", shell: true })
    : spawnSync("pnpm", ["exec", "wrangler", "deploy", "--dry-run", "--env=", "--outdir", bundleDirectory], { stdio: "inherit" });
  if (result.status !== 0) throw new Error("Wrangler dry-run failed; no size report accepted");
}
const built = inventory(".open-next");
const files = inventory(bundleDirectory, true).filter(file => !file.path.endsWith(".map") && file.path !== "README.md");
if (!files.some(file => /\.(?:js|mjs)$/.test(file.path))) throw new Error("Missing actual Worker entry module");
const browserJavaScript = built.filter(file => file.path.startsWith("assets/_next/static/") && file.path.endsWith(".js"));
const workerBytes = sum(files);
const limit = 64 * 1024 * 1024;
const report = {
  release: JSON.parse(readFileSync("package.json", "utf8")).version as string,
  label: argument("--label", "current"),
  measuredAt: new Date().toISOString(),
  source: "local generated artifacts; not a hosted latency benchmark",
  worker: { bytes: workerBytes, limitBytes: limit, remainingBytes: limit - workerBytes, files: files.length, largest: files.slice(0, 10) },
  openNext: { totalBytes: sum(built), files: built.length, largest: built.slice(0, 10) },
  browser: {
    allEmittedJavaScriptBytes: sum(browserJavaScript),
    allEmittedJavaScriptGzipBytes: browserJavaScript.reduce((total, file) => total + gzipSync(readFileSync(join(".open-next", file.path))).byteLength, 0),
    note: "Sum of all emitted chunks, not the initial payload of one route.",
  },
  limitSource: "https://developers.cloudflare.com/workers/platform/limits/#worker-size",
};
const output = argument("--output", "docs/evidence/p2-bundle-after.json");
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (workerBytes > limit) { console.error("Worker exceeds the 64 MiB uncompressed deployment limit"); process.exitCode = 1; }
