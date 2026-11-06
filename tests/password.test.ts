import bcrypt from "bcryptjs";
import { pbkdf2Sync } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  hashPassword,
  passwordIterations,
  passwordHashNeedsUpgrade,
  verifyPassword,
} from "@/lib/password";

afterEach(() => vi.unstubAllEnvs());

describe("Worker-native password migration", () => {
  it("creates and verifies a salted PBKDF2-SHA256 credential", async () => {
    const first = await hashPassword("Correct-Horse-7!");
    const second = await hashPassword("Correct-Horse-7!");

    expect(first).toMatch(/^pbkdf2_sha256_v2\$600000\$/);
    expect(first).not.toBe(second);
    expect(await verifyPassword("Correct-Horse-7!", first)).toBe(true);
    expect(await verifyPassword("wrong", first)).toBe(false);
    expect(passwordHashNeedsUpgrade(first)).toBe(false);
  });

  it("accepts a legacy 25000-round credential and marks it for upgrade", async () => {
    const salt = Buffer.alloc(16, 7);
    const hash = pbkdf2Sync("Legacy-Password-8!", salt, 25_000, 32, "sha256");
    const encoded = `pbkdf2_sha256$25000$${salt.toString("base64url")}$${hash.toString("base64url")}`;
    expect(await verifyPassword("Legacy-Password-8!", encoded)).toBe(true);
    expect(passwordHashNeedsUpgrade(encoded)).toBe(true);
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

  it("fails closed for invalid costs and missing production attestation", () => {
    for (const cost of ["NaN", "0", "99999", "600001", "100000.5"]) {
      vi.stubEnv("PBKDF2_ITERATIONS", cost);
      expect(() => passwordIterations()).toThrow("validated value");
    }
    vi.stubEnv("PBKDF2_ITERATIONS", "100000");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PBKDF2_VALIDATED_ITERATIONS", "");
    expect(() => passwordIterations()).toThrow("not been validated");
    vi.stubEnv("PBKDF2_VALIDATED_ITERATIONS", "100000");
    expect(passwordIterations()).toBe(100000);
    expect(passwordHashNeedsUpgrade("pbkdf2_sha256_v2$600000$salt$hash")).toBe(false);
  });

  it("rejects malformed encodings before deriving and bounds supplied passwords", async () => {
    const salt = Buffer.alloc(16, 7).toString("base64url");
    const hash = Buffer.alloc(32, 7).toString("base64url");
    const invalid = [
      `pbkdf2_sha256_v2$600000$${salt}$${hash}$extra`,
      `wrong$600000$${salt}$${hash}`,
      `pbkdf2_sha256_v2$10000.5$${salt}$${hash}`,
      `pbkdf2_sha256_v2$9999$${salt}$${hash}`,
      `pbkdf2_sha256_v2$600000$AA$${hash}`,
      `pbkdf2_sha256_v2$600000$${salt}$AA`,
      `pbkdf2_sha256_v2$600000$A$${hash}`,
      `pbkdf2_sha256_v2$600000$!!!$${hash}`,
    ];
    for (const value of invalid) expect(await verifyPassword("password", value)).toBe(false);
    expect(await verifyPassword("x".repeat(1025), `pbkdf2_sha256_v2$600000$${salt}$${hash}`)).toBe(false);
  });
});
