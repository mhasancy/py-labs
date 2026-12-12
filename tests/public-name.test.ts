import { describe, expect, it } from "vitest";
import { publicName } from "@/lib/public-name";

describe("publicName", () => {
  it("shows the first name and the last initial", () => {
    expect(publicName("Amina Khatun")).toBe("Amina K.");
    expect(publicName("  Md.  Mahadi   Hasan ")).toBe("Md. H.");
    expect(publicName("rafi hossain")).toBe("rafi H.");
  });
  it("keeps a single name and never returns an empty label", () => {
    expect(publicName("Sumi")).toBe("Sumi");
    expect(publicName("   ")).toBe("A learner");
    expect(publicName(null)).toBe("A learner");
    expect(publicName(undefined)).toBe("A learner");
  });
  it("caps a very long first word", () => {
    expect([...publicName("A".repeat(60))].length).toBe(24);
  });
});
