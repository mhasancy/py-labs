/**
 * The cheat sheet row validator (script/validate-cheatsheets.mjs): the shape
 * checks, a broken row failing, and every authored runnable row passing on
 * CPython in a fresh interpreter.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { checkSheetRows, checkSheetShape, findPython } from "../script/validate-cheatsheets.mjs";

type Row = { code: string; note: string; fragment?: unknown };
type Sheet = { moduleId: string; title: string; intro: string; sections: { heading: string; rows: Row[] }[] };

const sheet = (moduleId: string, rows: Row[]): Sheet => ({
  moduleId,
  title: `${moduleId}, cheat sheet`,
  intro: "Intro.",
  sections: [{ heading: "Section", rows }],
});

describe("cheat sheet validator", () => {
  it("passes a well-formed set and names every structural problem", () => {
    expect(checkSheetShape([sheet("a", [{ code: "print(1)", note: "One." }])], ["a"])).toEqual([]);
    const problems = checkSheetShape(
      [
        sheet("a", [{ code: " ", note: "Empty code." }]),
        sheet("a", [{ code: "x = 1", note: "" }]),
        sheet("ghost", [{ code: "x = 1", note: "Fine.", fragment: "yes" }]),
      ],
      ["a", "b"],
    );
    expect(problems).toEqual([
      'a "Section" row 1: empty code',
      "a: more than one sheet",
      'a "Section" row 1: empty note',
      "ghost: no such module",
      'ghost "Section" row 1: fragment must be true or false',
      "b: no cheat sheet",
    ]);
  });

  it("fails a row that raises and skips a fragment", () => {
    const python = findPython();
    const failures = checkSheetRows(
      [
        sheet("a", [
          { code: "print(undefined_name)", note: "Broken." },
          { code: "@functools.wraps(func)", note: "A shape.", fragment: true },
          { code: "import json\nprint(json.dumps([1]))", note: "Runs." },
        ]),
      ],
      python,
    );
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/^a "Section" row 1: NameError/);
  });

  it("passes every authored runnable row", () => {
    const sheets = (JSON.parse(readFileSync("content/cheatsheets.json", "utf8")) as { sheets: Sheet[] }).sheets;
    expect(checkSheetRows(sheets)).toEqual([]);
  }, 120_000);
});
