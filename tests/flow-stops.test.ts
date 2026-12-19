import { describe, expect, it } from "vite-plus/test";
import { isBrowsePage, nextStop } from "@/lib/flow";

describe("next-step band (gate G4)", () => {
  it("names a next page on the six pages G4 added", () => {
    for (const path of ["/projects", "/interview-questions", "/teachers", "/classes", "/flashcards", "/review"]) {
      expect(nextStop(path), path).not.toBeNull();
    }
  });

  it("sends a course to its own Labs and a module to its own cheat sheet", () => {
    expect(nextStop("/courses/python-foundations")?.href).toBe("/labs/python-foundations");
    expect(nextStop("/courses/python-foundations/basics")?.href).toBe("/cheatsheets/python-foundations/basics");
    expect(nextStop("/courses/python-foundations/basics/first-program")).toBeNull();
  });

  it("treats the new browse pages as browse pages and keeps tools still", () => {
    expect(isBrowsePage("/projects")).toBe(true);
    expect(isBrowsePage("/teachers")).toBe(true);
    expect(isBrowsePage("/flashcards")).toBe(false);
    expect(isBrowsePage("/playground")).toBe(false);
  });
});
