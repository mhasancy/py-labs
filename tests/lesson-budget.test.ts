import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("Foundations lesson budget", () => {
  it("every Foundations lesson meets the prose, structure and minutes budget", () => {
    const result = spawnSync(process.execPath, ["script/validate-lesson-budget.mjs"], { encoding: "utf8" });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("within budget");
  });
});
