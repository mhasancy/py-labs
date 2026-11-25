/**
 * Regenerates src/content from the authored JSON in /content. Run with
 * `pnpm content`; `predev` and `prebuild` run it too. The build itself lives in
 * script/content/build.mjs and is pure, so tests can check the committed
 * output against it.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildContent, OUTPUT_DIRS } from "./content/build.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "src", "content");
const { files, stats } = buildContent(join(root, "content"));

// Per-lesson directories are rebuilt whole, so a removed lesson leaves no stale file.
for (const dir of OUTPUT_DIRS) {
  rmSync(join(outDir, dir), { recursive: true, force: true });
  mkdirSync(join(outDir, dir), { recursive: true });
}
for (const [path, text] of files) writeFileSync(join(outDir, path), text);

console.log(
  `[content] ${stats.modules} modules · ${stats.lessons} lessons · ${stats.questions} quiz questions · ` +
    `${stats.exercises} exercises · ${stats.labTasks} Lab tasks · ${stats.referenceEntries} reference entries · ` +
    `${stats.cheatsheetRows} cheat sheet rows`,
);
