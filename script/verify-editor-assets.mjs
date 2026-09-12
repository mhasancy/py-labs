/** Verify pinned, vendored browser editor assets without a network dependency. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("public/codemirror/manifest.json", root), "utf8"));
const expected = ["lib/codemirror.css", "lib/codemirror.js", "mode/python/python.js", "addon/edit/matchbrackets.js", "addon/selection/active-line.js", "addon/comment/comment.js", "LICENSE"];
if (manifest.name !== "CodeMirror" || manifest.version !== "5.65.16" || manifest.license !== "MIT" || manifest.assets.length !== expected.length) throw new Error("Unexpected editor manifest");
for (const name of expected) {
  const path = `public/codemirror/5.65.16/${name}`;
  const entries = manifest.assets.filter(asset => asset.path === path);
  if (entries.length !== 1 || entries[0].source !== `https://cdn.jsdelivr.net/npm/codemirror@5.65.16/${name}`) throw new Error(`Invalid asset entry: ${path}`);
  const bytes = readFileSync(new URL(path, root));
  if (bytes.length !== entries[0].bytes || createHash("sha256").update(bytes).digest("hex") !== entries[0].sha256) throw new Error(`Editor asset checksum mismatch: ${resolve(path)}`);
}
console.log("PASS: 6 pinned CodeMirror browser assets and MIT license verified");
