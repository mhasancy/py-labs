import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const view = readFileSync(
  new URL("../src/components/lesson-v3-view.tsx", import.meta.url),
  "utf8",
);

describe("lesson v3 view-mode toggle", () => {
  it("marks selection with more than a fill (bordered unselected state)", () => {
    // Both options always carry a border so toggling never shifts layout,
    // and the unselected option reads as a button rather than plain text.
    expect(view).toContain("border-transparent shadow-xs font-bold");
    expect(view).toContain("border-border bg-card text-muted-fg shadow-xs");
    expect(view).not.toContain("hover:bg-card/50");
  });
  it("exposes the pressed state to assistive technology", () => {
    expect(view).toContain('aria-pressed={tableMode === "cards"}');
    expect(view).toContain('aria-pressed={tableMode === "table"}');
  });
  it("gives the stepper/flow toggle the same unmistakable selected state", () => {
    expect(view).toContain('aria-pressed={cpythonMode === "stepper"}');
    expect(view).toContain('aria-pressed={cpythonMode === "flow"}');
    expect(view).toContain("Interactive Stepper");
    expect(view).toContain("Complete 4-Stage Flow");
    expect(view).not.toContain('"bg-card text-foreground shadow-xs font-bold"');
  });
});
