import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "@typescript/typescript6";
import { describe, expect, it } from "vite-plus/test";

const root = process.cwd();
const spec = readFileSync(join(root, "openapi.yaml"), "utf8");
const catalog = spec.split("x-next-server-actions:\n")[1]?.split("\nx-user-schema:")[0] ?? "";
const cataloged = [...catalog.matchAll(/^- module: (.+)\n  name: (.+)$/gm)].map((match) => ({ module: match[1], name: match[2] }));
function files(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(directory, entry.name)) : [join(directory, entry.name)],
  );
}
describe("actual API documentation inventory", () => {
  it("documents every real route and does not invent REST paths for Server Actions", () => {
    const actual = files(join(root, "src/app/api")).filter((file) => /[\\/]route\.ts$/.test(file))
      .map((file) => "/" + relative(join(root, "src/app"), file).replace(/\\/g, "/").replace(/\/route\.ts$/, "").replace(/\[([^\]]+)\]/g, "{$1}"));
    const documented = [...spec.matchAll(/^  (\/[^\n]+):$/gm)].map((match) => match[1]);
    expect(documented.sort()).toEqual(actual.sort());
  });
  it("catalogs every compiled action export once per source module", () => {
    const actual: string[] = [];
    for (const directory of ["src/actions", "src/app/actions"]) {
      for (const file of files(join(root, directory)).filter((path) => path.endsWith(".ts"))) {
        const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
        for (const statement of source.statements) {
          if (ts.isFunctionDeclaration(statement) && statement.name && statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
            actual.push(`${relative(root, file).replace(/\\/g, "/")}:${statement.name.text}`);
          }
        }
      }
    }
    const documented = cataloged.map(({ module, name }) => `${module}:${name}`);
    expect(documented.sort()).toEqual(actual.sort());
  });
  it("gives every cataloged action a row under its module in docs/API_REFERENCE.md", () => {
    const reference = readFileSync(join(root, "docs/API_REFERENCE.md"), "utf8");
    const sections = new Map(reference.split(/^### /m).slice(1).map((section) => [section.slice(0, section.indexOf("\n")).trim(), section]));
    const missing = cataloged.filter(({ module, name }) => !sections.get(module)?.includes(`| \`${name}\` |`)).map(({ module, name }) => `${module}:${name}`);
    expect(missing).toEqual([]);
  });
});
