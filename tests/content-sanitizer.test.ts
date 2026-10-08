import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The index plus every lazily loaded lesson body: splitting must not shrink what this guard scans.
const contentDir = new URL("../src/content/", import.meta.url);
const bundle = [
  readFileSync(new URL("bundle.json", contentDir), "utf8"),
  ...readdirSync(new URL("lessons/", contentDir)).map((file) => readFileSync(new URL(`lessons/${file}`, contentDir), "utf8")),
].join("\n");
const converter = readFileSync(
  new URL("../script/convert-enriched-to-blocks.ts", import.meta.url),
  "utf8",
);

describe("lesson content sanitization", () => {
  it("ships no active content in rendered lesson HTML", () => {
    expect(bundle).not.toMatch(/<script[\s>]/i);
    expect(bundle).not.toMatch(/ on[a-z]+\s*=/i);
    expect(bundle).not.toMatch(/javascript:/i);
    expect(bundle).not.toMatch(/data:text\/html/i);
    expect(bundle).not.toContain("<iframe");
    expect(bundle).not.toContain("<form");
    expect(bundle).not.toContain("<object");
    expect(bundle).not.toContain("<embed");
  });

  it("keeps the authored diagram styling the sanitizer must preserve", () => {
    expect(bundle).toContain("stop-opacity");
    expect(bundle).toContain("stroke-dasharray");
  });

  it("sanitizes at a single build-time choke point without import side effects", () => {
    expect(converter).toContain("sanitizeLessonHtml");
    expect(converter).toContain("allowVulnerableTags: false");
    expect(converter).toContain("pathToFileURL(process.argv[1]");
  });
});
