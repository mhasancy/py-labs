import { describe, expect, it } from "vite-plus/test";
import { safeInternalDestination } from "@/lib/auth-navigation";

describe("safeInternalDestination", () => {
  it("keeps valid in-app paths, queries and fragments", () => {
    expect(safeInternalDestination("/dashboard", "/account")).toBe(
      "/dashboard",
    );
    expect(
      safeInternalDestination("/files?folder=mine#recent", "/account"),
    ).toBe("/files?folder=mine#recent");
  });

  it("uses the fallback for empty and external destinations", () => {
    for (const value of [
      "",
      "dashboard",
      "https://example.com",
      "//example.com/path",
      "/\\example.com/path",
    ]) {
      expect(safeInternalDestination(value, "/account")).toBe("/account");
    }
  });

  it("keeps normalized in-app paths and rejects a normalized double slash", () => {
    expect(safeInternalDestination("/docs/../account?tab=profile", "/dashboard"))
      .toBe("/account?tab=profile");
    expect(safeInternalDestination("/docs/..//", "/dashboard")).toBe("/dashboard");
  });
});
