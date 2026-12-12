import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { banglaTextProblem, checkedBangla } from "../script/content/bangla.mjs";
import { lessonBody } from "../script/content/lesson-body.mjs";

// Built from a code point so this file never holds the character it bans.
const EM_DASH = String.fromCodePoint(0x2014);
const WHY = "পাইথন শেখা সহজ।";
const POINTS = ["`print()` লেখা দেখায়।", "নাম একটা মান ধরে রাখে।"];

describe("Bangla note text rules (WI-8)", () => {
  it("accepts Bangla prose with code in backticks", () => {
    expect(banglaTextProblem(WHY)).toBeNull();
    expect(banglaTextProblem("`x += 1` মানে `x = x + 1`।")).toBeNull();
  });

  it("rejects Latin letters outside code, an em dash, emoji, empty text and English-only text", () => {
    expect(banglaTextProblem("পাইথন is easy")).toMatch(/Latin/);
    expect(banglaTextProblem(`পাইথন ${EM_DASH} সহজ`)).toMatch(/em dash/);
    expect(banglaTextProblem(`পাইথন সহজ ${String.fromCodePoint(0x1f600)}`)).toMatch(/emoji/);
    expect(banglaTextProblem("  ")).toMatch(/empty/);
    expect(banglaTextProblem("`print()`")).toMatch(/no Bangla/);
  });
});

describe("checkedBangla", () => {
  it("returns nothing for a lesson without notes", () => {
    expect(checkedBangla({ why_this_matters: "Why" }, "l1", true)).toBeNull();
  });

  it("needs bn_checked, and refuses bn_checked without notes", () => {
    expect(() => checkedBangla({ why_this_matters_bn: WHY }, "l1", true)).toThrow(/bn_checked/);
    expect(() => checkedBangla({ bn_checked: true }, "l1", true)).toThrow(/no Bangla notes/);
  });

  it("names the field and line that break a rule", () => {
    expect(() => checkedBangla({ key_takeaways_bn: ["ঠিক আছে।", "not Bangla"], bn_checked: false }, "l1", true)).toThrow(
      /l1: key_takeaways_bn\.1 has Latin letters/,
    );
    expect(() => checkedBangla({ key_takeaways_bn: [], bn_checked: true }, "l1", true)).toThrow(/1 to 8 lines/);
  });

  it("keeps an unchecked draft only when drafts are asked for, and marks it", () => {
    const source = { why_this_matters_bn: WHY, key_takeaways_bn: POINTS, bn_checked: false };
    expect(checkedBangla(source, "l1", false)).toBeNull();
    expect(checkedBangla(source, "l1", true)).toEqual({ draft: true, why_this_matters: WHY, key_takeaways: POINTS });
  });

  it("always keeps a checked note", () => {
    expect(checkedBangla({ why_this_matters_bn: WHY, bn_checked: true }, "l1", false)).toEqual({ draft: false, why_this_matters: WHY });
  });
});

describe("Bangla notes in the built lesson", () => {
  const authored = (extra: Record<string, unknown>) => ({
    id: "demo",
    title: "Demo",
    enriched_content: { concept_explanation: "Text", key_takeaways: ["One"], ...extra },
  });

  it("leaves the source fields out of the public lesson, with or without drafts", () => {
    const notes = { why_this_matters_bn: WHY, key_takeaways_bn: POINTS, bn_checked: false };
    for (const drafts of [false, true]) {
      const { enriched, publicLesson } = lessonBody(authored(notes), new Set(), new Set(), [], drafts);
      const json = JSON.stringify(publicLesson);
      expect(json).not.toContain("why_this_matters_bn");
      expect(json).not.toContain("bn_checked");
      expect(Boolean(enriched.bangla)).toBe(drafts);
    }
  });

  it("every authored lesson's Bangla notes pass the rules", () => {
    const dir = join(process.cwd(), "content", "lessons");
    let withNotes = 0;
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) {
      const lesson = JSON.parse(readFileSync(join(dir, file), "utf8"));
      const source = lesson.enriched_content ?? lesson;
      const notes = checkedBangla(source, lesson.id, true);
      if (notes) withNotes += 1;
    }
    expect(withNotes).toBeGreaterThanOrEqual(2);
  });
});
