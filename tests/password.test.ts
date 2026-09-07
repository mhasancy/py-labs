import bcrypt from "bcryptjs";
import { describe, expect, it } from "vitest";
import {
  hashPassword,
  passwordHashNeedsUpgrade,
  verifyPassword,
} from "@/lib/password";

describe("Worker-native password migration", () => {
  it("creates and verifies a salted PBKDF2-SHA256 credential", async () => {
    const first = await hashPassword("Correct-Horse-7!");
    const second = await hashPassword("Correct-Horse-7!");

    expect(first).toMatch(/^pbkdf2_sha256\$100000\$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword("Correct-Horse-7!", first)).toBe(true);
    expect(await verifyPassword("wrong", first)).toBe(false);
    expect(passwordHashNeedsUpgrade(first)).toBe(false);

    // Older 25,000 work factor hashes must verify successfully but trigger upgrade
    const olderPbkdf2 =
      "pbkdf2_sha256$25000$W19iZWRsaWZmX3NhbHRd$47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=";
    expect(passwordHashNeedsUpgrade(olderPbkdf2)).toBe(true);
  });

  it("verifies bcrypt only as a legacy format and marks it for upgrade", async () => {
    const legacy = bcrypt.hashSync("Legacy-Password-8!", 4);
    expect(await verifyPassword("Legacy-Password-8!", legacy)).toBe(true);
    expect(await verifyPassword("wrong", legacy)).toBe(false);
    expect(passwordHashNeedsUpgrade(legacy)).toBe(true);
  });

  it("rejects empty, malformed, and excessive-work-factor hashes", async () => {
    expect(await verifyPassword("anything", "")).toBe(false);
    expect(await verifyPassword("anything", "not-a-hash")).toBe(false);
    expect(
      await verifyPassword(
        "anything",
        "pbkdf2_sha256$99999999$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      ),
    ).toBe(false);
  });
});
