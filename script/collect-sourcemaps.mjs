/** Collect only server maps into a private CI artifact. Never copy maps to public assets/R2. */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, copyFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
const root = process.cwd();
const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const release = process.env.RELEASE_ID || `v${pkg.version}`;
if (!/^v?\d{1,4}\.\d{1,4}\.\d{1,4}(?:-[a-f0-9]{7,40})?$/.test(release)) throw new Error("Invalid RELEASE_ID");
async function files(path) {
  let entries;
  try { entries = await readdir(path, { withFileTypes: true }); } catch (error) { if (error.code === "ENOENT") return []; throw error; }
  const result = [];
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const child = join(path, entry.name);
    if (entry.isDirectory()) result.push(...await files(child));
    else if (entry.isFile()) result.push(child);
  }
  return result;
}
const publicFiles = [...await files(join(root, ".next/static")), ...await files(join(root, ".open-next/assets")), ...await files(join(root, "public"))];
if (publicFiles.some((file) => file.endsWith(".map"))) throw new Error("A source map is exposed in public assets; remove it before release");
const candidates = [...await files(join(root, ".next/server")), ...await files(join(root, ".open-next/server-functions"))].filter((file) => file.endsWith(".map"));
if (!candidates.length) throw new Error("No server source maps found; run the production build first");
const output = join(root, "artifacts/private-sourcemaps", release);
const manifest = [];
for (const source of candidates) {
  const name = relative(root, source);
  const target = join(output, name);
  await mkdir(join(target, ".."), { recursive: true });
  await copyFile(source, target);
  manifest.push({ path: name, sha256: createHash("sha256").update(await readFile(source)).digest("hex") });
}
await writeFile(join(output, "manifest.json"), JSON.stringify({ release, visibility: "private", files: manifest }, null, 2) + "\n");
console.log(`Collected ${manifest.length} server source maps for ${release}. Store artifacts/private-sourcemaps as an access-restricted CI artifact, never a public deployment asset.`);
