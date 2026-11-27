import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

const sitemap = readFileSync(new URL("../src/app/sitemap.ts", import.meta.url), "utf8");

describe("sitemap routes", () => {
  it("emits module exams at their real /exam/module/[id] route", () => {
    expect(sitemap).toContain("/exam/module/${mod.id}");
    expect(sitemap).not.toMatch(/\/exam\/\$\{mod\.id\}/);
  });
  it("lists one final exam per released course", async () => {
    const { default: build } = await import("../src/app/sitemap");
    const finals = build().map((entry) => new URL(entry.url).pathname).filter((path) => path.startsWith("/exam/final"));
    expect(finals).toEqual(["/exam/final/python-foundations-v1", "/exam/final/practical-python-v1", "/exam/final/python-in-depth-v1"]);
  });
});
