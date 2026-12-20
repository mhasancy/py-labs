import { describe, expect, it } from "vitest";
import { projectName } from "../src/lib/project-name";

describe("projectName", () => {
  it("drops the Project prefix and starts with a capital", () => {
    expect(projectName("Project: number guessing game")).toBe("Number guessing game");
    expect(projectName("Project: OOP bank account system")).toBe("OOP bank account system");
    expect(projectName("Caesar cipher")).toBe("Caesar cipher");
  });
});
