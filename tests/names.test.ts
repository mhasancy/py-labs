import { describe, expect, it } from "vite-plus/test";
import { normalizeDisplayName } from "../src/lib/names";

describe("display name normalization", () => {
  it("capitalizes the first letter and lowercases the rest per word", () => {
    expect(normalizeDisplayName("mahadi hasan")).toBe("Mahadi Hasan");
    expect(normalizeDisplayName("  GRACE   hopper  ")).toBe("Grace Hopper");
    expect(normalizeDisplayName("aDA lOVELACE")).toBe("Ada Lovelace");
  });
  it("handles hyphenated and apostrophe names", () => {
    expect(normalizeDisplayName("anne-marie o'connor")).toBe("Anne-Marie O'Connor");
  });
  it("leaves digits and collapses whitespace", () => {
    expect(normalizeDisplayName("user  1234")).toBe("User 1234");
    expect(normalizeDisplayName("")).toBe("");
  });
});
