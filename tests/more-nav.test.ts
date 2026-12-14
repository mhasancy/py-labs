/** Projects is reachable from the More menu (plan V10, owner answer R2, 2026-12-14). */
import { describe, expect, it } from "vitest";
import { MORE_NAV } from "../src/components/shell/nav-items";

describe("More menu", () => {
  it("lists Projects with its description", () => {
    const item = MORE_NAV.find((entry) => entry.href === "/projects");
    expect(item).toMatchObject({ label: "Projects", description: "Guided projects to build", testId: "link-more-projects" });
    expect(item?.match).toEqual(["/projects"]);
  });

  it("keeps every earlier item", () => {
    expect(MORE_NAV.map((entry) => entry.href)).toEqual(
      expect.arrayContaining(["/reference", "/cheatsheets", "/review", "/flashcards", "/leaderboard", "/classes"]),
    );
  });
});
