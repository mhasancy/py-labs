/**
 * Build-output guard: no hint, solution, expected output, test or quiz answer
 * from src/content/lesson-secrets.json may appear in the files shipped to the
 * browser. Run after `pnpm build`; it reads .next/static only.
 *
 * Teaching content that is public by design (worked examples, FAQ answers) can
 * legitimately repeat a secret's text, so a value is only a leak if it is not
 * also present in the public lesson JSON.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { splitLesson } from "./lesson-public.mjs";

const staticDir = join(".next", "static");
if (!existsSync(staticDir)) throw new Error("Run `pnpm build` first: .next/static is missing.");

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : /\.(js|json|html|txt)$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
// Prerendered page HTML and RSC payloads also reach the browser (component props live there).
const serverAppDir = join(".next", "server", "app");
const walkPages = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walkPages(join(dir, entry.name)) : /\.(html|rsc|body)$/.test(entry.name) ? [join(dir, entry.name)] : [],
  );
const shipped = [...walk(staticDir), ...(existsSync(serverAppDir) ? walkPages(serverAppDir) : [])].map((file) => [file, readFileSync(file, "utf8")]);

// Every authored secret, not only the revealable subset in lesson-secrets.json.
const lessonsDir = join("content", "lessons");
const secrets = Object.fromEntries(
  readdirSync(lessonsDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => [file.slice(0, -5), splitLesson(JSON.parse(readFileSync(join(lessonsDir, file), "utf8"))).secrets]),
);
const MIN_LENGTH = 12; // short answers such as "4" or "True" would match anything
const publicDir = join("src", "content", "lessons-public");
// Any public lesson counts: a one-line hint can equal a code line in a sibling lesson's worked example.
const publicText = readdirSync(publicDir).map((file) => readFileSync(join(publicDir, file), "utf8")).join("\n");
const leaks = [];
let checked = 0;

for (const [lessonId, byPath] of Object.entries(secrets)) {
  for (const [path, value] of Object.entries(byPath)) {
    for (const text of Array.isArray(value) ? value : [value]) {
      if (typeof text !== "string" || text.length < MIN_LENGTH) continue;
      const escaped = JSON.stringify(text).slice(1, -1);
      if (publicText.includes(escaped)) continue;
      checked += 1;
      const hit = shipped.find(([, content]) => content.includes(escaped));
      if (hit) leaks.push(`${lessonId} ${path} -> ${hit[0]}`);
    }
  }
}

if (leaks.length) {
  const perLesson = new Map();
  for (const leak of leaks) {
    const id = leak.split(" ")[0];
    perLesson.set(id, (perLesson.get(id) ?? 0) + 1);
  }
  const summary = [...perLesson].map(([id, count]) => `${id}: ${count}`).join("\n");
  throw new Error(`${leaks.length} lesson secrets in ${perLesson.size} lessons are present in client output:\n${summary}\n${leaks.join("\n")}`);
}
console.log(`PASS: ${checked} lesson secret strings are absent from ${shipped.length} shipped files`);
