/** Detect accidental whole-curriculum runtime imports in the client module graph. */
import ts from "@typescript/typescript6";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
function walk(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(root, entry.name)) : /\.[tj]sx?$/.test(entry.name) ? [join(root, entry.name)] : []);
}
const rawLessonImports = [];
const files = walk("src"), fileSet = new Set(files), dependencies = new Map(), clients = [], servers = new Set();
for (const path of files) {
  const ast = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const directives = ast.statements.filter(node => ts.isExpressionStatement(node) && ts.isStringLiteral(node.expression)).map(node => node.expression.text);
  if (directives.includes("use client")) clients.push(path);
  if (directives.includes("use server")) servers.add(path);
  const imports = [];
  for (const node of ast.statements) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
    const clause = node.importClause;
    if (clause?.isTypeOnly) continue;
    if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings) && clause.namedBindings.elements.every(item => item.isTypeOnly) && !clause.name) continue;
    const name = node.moduleSpecifier.text;
    if (directives.includes("use client") && /content\/lesson-secrets\.json$/.test(name)) throw new Error(`Server-only lesson secrets imported by a client module: ${path}`);
    // The raw lesson JSON carries answer keys, solutions, hints and tests; client code gets content/lessons-public.
    if (directives.includes("use client") && /content\/lessons\/[^"]+\.json$/.test(name)) rawLessonImports.push(path);
    if (!name.startsWith("@/") && !name.startsWith(".")) continue;
    const base = name.startsWith("@/") ? `src/${name.slice(2)}` : join(dirname(path), name);
    if (path !== "src/content/index.ts" && /content\/bundle\.json$/.test(base)) throw new Error(`Import the curriculum through the typed server boundary: ${path}`);
    const target = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find(candidate => existsSync(candidate) && fileSet.has(candidate));
    if (target) imports.push(target);
  }
  dependencies.set(path, imports);
}
const failures = [];
for (const client of clients) {
  const visited = new Set();
  function inspect(file, path) {
    if (visited.has(file) || servers.has(file)) return; // Next compiles server actions into opaque client references.
    visited.add(file);
    if (file === "src/content/index.ts") { failures.push(path.join(" -> ")); return; }
    for (const dependency of dependencies.get(file) ?? []) inspect(dependency, [...path, dependency]);
  }
  inspect(client, [client]);
}
if (rawLessonImports.length) throw new Error(`Client modules import raw lesson JSON (answer keys, solutions). Use content/lessons-public and revealLessonSecret:\n${rawLessonImports.join("\n")}`);
if (failures.length) throw new Error(`Full answer-bank import is reachable from client JavaScript:\n${failures.join("\n")}`);
console.log(`PASS: ${clients.length} client component graphs do not bundle the complete curriculum/answer bank`);
