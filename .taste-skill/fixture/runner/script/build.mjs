import ts from "@typescript/typescript6";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const root = new URL("../", import.meta.url);
await mkdir(new URL("public/", root), { recursive: true });
for (const name of ["protocol", "output-buffer", "frame", "runtime"]) {
  const source = await readFile(new URL(`src/${name}.ts`, root), "utf8");
  const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, strict: true }, fileName: `${name}.ts`, reportDiagnostics: true });
  if (result.diagnostics?.some((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)) throw new Error(`Runner compilation failed: ${name}`);
  await writeFile(new URL(`public/${name}.mjs`, root), result.outputText.replaceAll('from "./protocol"', 'from "./protocol.mjs"').replaceAll('from "./output-buffer"', 'from "./output-buffer.mjs"'));
}
console.log("Runner browser modules compiled. Full type safety is checked by pnpm typecheck.");
