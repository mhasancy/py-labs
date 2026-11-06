import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");

describe("sitemap routes", () => {
  it("emits module exams at their real /exam/module/[id] route", () => {
    expect(sitemap).toContain("/exam/module/${mod.id}");
    expect(sitemap).not.toMatch(/\/exam\/\$\{mod\.id\}/);
  });
  it("keeps the final exam entry", () => {
    expect(sitemap).toContain("/exam/final");
  });
});
