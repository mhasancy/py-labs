import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vite-plus/test";
import ts from "@typescript/typescript6";
import legacyNames from "./legacy-export-contract.json";
vi.mock("server-only", () => ({}));

/** Regression gates for real code ownership and the public pre-refactor async API. */
describe("query domain architecture", () => {
  it("preserves every pre-refactor runtime export through both compatibility facades", async () => {
    const legacy = await import("@/lib/queries") as Record<string, unknown>;
    const db = await import("@/db/queries") as Record<string, unknown>;
    const domains = await import("@/db/queries/index") as Record<string, unknown>;
    for (const name of legacyNames) {
      expect(legacy, `missing legacy export ${name}`).toHaveProperty(name);
      expect(legacy[name]).toBe(domains[name]);
      expect(db[name]).toBe(domains[name]);
      if (name !== "SECURITY_MAX_ATTEMPTS") expect(typeof domains[name]).toBe("function");
    }
  });
  it("keeps real implementations in the domains and contains no domain import cycles", () => {
    const directory = resolve("src/db/queries");
    const names = readdirSync(directory).filter((name) => name.endsWith(".ts") && name !== "index.ts");
    const edges = new Map<string, string[]>();
    for (const name of names) {
      const body = readFileSync(resolve(directory, name), "utf8");
      const ast = ts.createSourceFile(name, body, ts.ScriptTarget.Latest, true);
      const deps = ast.statements.flatMap((node) => {
        if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) return [];
        const moduleName = node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier) ? node.moduleSpecifier.text : "";
        expect(moduleName).not.toBe("@/lib/queries");
        expect(moduleName).not.toBe("@/db/queries");
        return moduleName.startsWith("./") ? [`${moduleName.slice(2)}.ts`] : [];
      });
      edges.set(name, deps);
    }
    function visit(name: string, stack: string[]) {
      expect(stack, `circular query dependency: ${[...stack, name].join(" -> ")}`).not.toContain(name);
      for (const dependency of edges.get(name) ?? []) visit(dependency, [...stack, name]);
    }
    for (const name of names) visit(name, []);
    for (const facade of ["src/lib/queries.ts", "src/db/queries.ts"]) {
      expect(readFileSync(resolve(facade), "utf8").split("\n").length).toBeLessThan(10);
    }
  });
  it("keeps all authority domains on primary helpers", () => {
    for (const domain of ["auth", "sessions", "user-record", "users", "files", "certificates", "notifications"]) {
      expect(readFileSync(resolve(`src/db/queries/${domain}.ts`), "utf8")).not.toMatch(/\b(?:getReadDb|rawReadAll|rawReadGet)\b/);
    }
  });
});
