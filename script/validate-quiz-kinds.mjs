#!/usr/bin/env node
/**
 * Runs the code-bearing quiz kinds on real CPython and fails when a question
 * does not behave as authored (content/quizzes/<lessonId>.json):
 *
 * - fill-blank: every `accept` entry put into the ___ gap prints `expectedOutput`;
 * - order-lines: `lines` joined in the stated order print `expectedOutput`, and
 *   the reversed order does not;
 * - match-output: every snippet prints exactly its paired output.
 *
 * Choice and multi-select questions carry no runnable code and are covered by
 * the shape rules in script/content.mjs. PYTHON overrides the interpreter.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const quizDir = join(root, "content", "quizzes");
const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
const work = mkdtempSync(join(tmpdir(), "validate-quiz-"));
process.on("exit", () => rmSync(work, { recursive: true, force: true }));

function run(code) {
  const file = join(work, "snippet.py");
  writeFileSync(file, code);
  const result = spawnSync(python, ["-I", file], { encoding: "utf8", timeout: 10_000, cwd: work });
  return { ok: result.status === 0, stdout: (result.stdout ?? "").replaceAll("\r\n", "\n").trim(), stderr: (result.stderr ?? "").trim().split("\n").at(-1) };
}

const failures = [];
let checked = 0;
for (const file of readdirSync(quizDir).filter((name) => name.endsWith(".json")).sort()) {
  for (const q of JSON.parse(readFileSync(join(quizDir, file), "utf8")).questions) {
    const fail = (message) => failures.push(`${q.id} (${q.kind}): ${message}`);
    if (q.kind === "fill-blank") {
      checked += 1;
      for (const accepted of q.accept) {
        const result = run(q.code.replace("___", accepted));
        if (!result.ok || result.stdout !== q.expectedOutput.trim()) fail(`accept ${JSON.stringify(accepted)} printed ${JSON.stringify(result.ok ? result.stdout : result.stderr)}`);
      }
    } else if (q.kind === "order-lines") {
      checked += 1;
      const ordered = run(q.lines.join("\n"));
      if (!ordered.ok || ordered.stdout !== q.expectedOutput.trim()) fail(`stated order printed ${JSON.stringify(ordered.ok ? ordered.stdout : ordered.stderr)}`);
      const reversed = run([...q.lines].reverse().join("\n"));
      if (reversed.ok && reversed.stdout === q.expectedOutput.trim()) fail("reversed order also works");
    } else if (q.kind === "match-output") {
      checked += 1;
      for (const pair of q.pairs) {
        const result = run(pair.snippet);
        if (!result.ok || result.stdout !== pair.output.trim()) fail(`${JSON.stringify(pair.snippet)} printed ${JSON.stringify(result.ok ? result.stdout : result.stderr)}`);
      }
    }
  }
}

if (failures.length) {
  console.error(`validate-quiz-kinds: ${failures.length} problem(s)\n${failures.map((f) => `  - ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`validate-quiz-kinds: ${checked} code question(s) ran on ${spawnSync(python, ["-V"], { encoding: "utf8" }).stdout.trim()}`);
