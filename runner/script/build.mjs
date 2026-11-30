import ts from "@typescript/typescript6";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const root = new URL("../", import.meta.url);
await mkdir(new URL("public/", root), { recursive: true });
const compiled = {};
for (const name of ["protocol", "output-buffer", "frame", "runtime"]) {
  const source = await readFile(new URL(`src/${name}.ts`, root), "utf8");
  const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, strict: true }, fileName: `${name}.ts`, reportDiagnostics: true });
  if (result.diagnostics?.some((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)) throw new Error(`Runner compilation failed: ${name}`);
  compiled[name] = result.outputText;
}

const linked = (text) => text.replaceAll('from "./protocol"', 'from "./protocol.mjs"').replaceAll('from "./output-buffer"', 'from "./output-buffer.mjs"');
for (const name of ["protocol", "output-buffer", "frame"]) await writeFile(new URL(`public/${name}.mjs`, root), linked(compiled[name]));

/*
 * The interpreter Worker is one self-contained file. Every module a module
 * Worker imports statically is fetched as a worker script, so Firefox and
 * WebKit check those imports against the Worker's own `worker-src 'none'`
 * and refuse them (Chromium does not). Inlining keeps `worker-src 'none'`,
 * which stops learner code from starting nested Workers. Pyodide is still
 * loaded with a dynamic import(), which `script-src` governs.
 */
const inline = (text) => text
  .replace(/^import [^;]*? from "\.\/[a-z-]+";\n/gm, "")
  .replace(/^export (?=(?:const|let|function|async function|class) )/gm, "")
  .replace(/^export \{\};\n?/gm, "");
const runtime = [
  "// Built by runner/script/build.mjs from protocol.ts, output-buffer.ts and runtime.ts.",
  inline(compiled.protocol),
  inline(compiled["output-buffer"]),
  inline(compiled.runtime),
].join("\n");
if (/^\s*(?:import\s[^(]|export\s)/m.test(runtime)) throw new Error("Runner runtime must be self-contained: a static import or export is left");
await writeFile(new URL("public/runtime.mjs", root), runtime);
console.log("Runner browser modules compiled. Full type safety is checked by pnpm typecheck.");
