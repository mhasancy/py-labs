/**
 * The validation contracts every form action leans on. If these drift, the
 * server actions reject good input or accept bad input silently.
 */
import { describe, expect, it } from "vite-plus/test";
import {
  identifierSchema,
  loginSchema,
  otpResetSchema,
  passwordFailedRules,
  passwordSchema,
  signupSchema,
} from "@/lib/scoring";

const STRONG = "Sunset#7-long";

describe("signupSchema", () => {
  const base = {
    username: "ada_lovelace",
    name: "Ada Lovelace",
    password: STRONG,
    confirm: STRONG,
  };

  it("accepts a normal signup — no email required", () => {
    expect(signupSchema.safeParse(base).success).toBe(true);
  });

  it("lower-cases the username so lookups cannot miss on case", () => {
    const parsed = signupSchema.safeParse({
      ...base,
      username: "  Ada_99_x ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.username).toBe("ada_99_x");
  });

  it("enforces the 4–15 character ID window", () => {
    for (const handle of ["a", "ab", "abc", "a".repeat(16)]) {
      expect(
        signupSchema.safeParse({ ...base, username: handle }).success,
      ).toBe(false);
    }
    expect(
      signupSchema.safeParse({ ...base, username: "a".repeat(4) }).success,
    ).toBe(true);
    expect(
      signupSchema.safeParse({ ...base, username: "a".repeat(15) }).success,
    ).toBe(true);
  });

  it("accepts dots and hyphens but still rejects digit starts, spaces and other symbols", () => {
    for (const handle of [
      "ada.lovelace",
      "ada-lovelace",
      "py_coder.1",
      "ada-1",
    ]) {
      expect(
        signupSchema.safeParse({ ...base, username: handle }).success,
      ).toBe(true);
    }
    for (const handle of ["1stplace", "has space", "has!mark", ".leading"]) {
      expect(
        signupSchema.safeParse({ ...base, username: handle }).success,
      ).toBe(false);
    }
  });

  it("requires the password pair to match", () => {
    const mismatched = signupSchema.safeParse({
      ...base,
      confirm: `${STRONG}x`,
    });
    expect(mismatched.success).toBe(false);
    if (!mismatched.success) {
      const issue = mismatched.error.issues.find((i) => i.path[0] === "confirm");
      expect(issue?.message).toMatch(/do not match/i);
    }
  });

  it("rejects names that are too short", () => {
    expect(signupSchema.safeParse({ ...base, name: "A" }).success).toBe(false);
  });
});

describe("password policy", () => {
  it("accepts an 8–64 character mix of cases, digits and symbols", () => {
    expect(passwordFailedRules("Sunset#7-long")).toEqual([]);
    expect(passwordFailedRules("Ab1!xy-longer")).toEqual([]);
    expect(passwordFailedRules("VeryLongPassword123!WithPlentyOfCharacters456@")).toEqual([]);
  });

  it("flags each unmet rule by label", () => {
    const failed = passwordFailedRules("sunset77").map((rule) => rule.label);
    expect(failed).toContain("At least 1 uppercase letter");
    expect(failed).toContain("At least 1 symbol");

    expect(passwordFailedRules("SUNSET#7X").map((r) => r.label)).toContain(
      "At least 1 lowercase letter",
    );
    expect(passwordFailedRules("Sunset#xy").map((r) => r.label)).toContain(
      "At least 1 digit",
    );
  });

  it("enforces the 8–64 window from both ends", () => {
    const labels = (pw: string) =>
      passwordFailedRules(pw).map((rule) => rule.label);
    expect(labels("Aa1!a")).toContain("Between 8 and 64 characters"); // 5
    expect(labels(`Aa1!${"a".repeat(61)}`)).toContain(
      "Between 8 and 64 characters",
    ); // 65
    expect(labels("Aa1!aaaa")).not.toContain("Between 8 and 64 characters"); // 8
  });
});

describe("identifierSchema / loginSchema", () => {
  it("accepts usernames and email addresses alike", () => {
    expect(identifierSchema.safeParse("ada_lovelace").success).toBe(true);
    expect(identifierSchema.safeParse("Ada@Example.com").success).toBe(true);
  });

  it("requires an identifier and a non-empty password", () => {
    expect(loginSchema.safeParse({ identity: "ada", password: "x" }).success)
      .toBe(true);
    expect(loginSchema.safeParse({ identity: "", password: "x" }).success)
      .toBe(false);
    expect(loginSchema.safeParse({ identity: "ada", password: "" }).success)
      .toBe(false);
  });
});

describe("otpResetSchema", () => {
  it("demands six digits, the full policy and matching passwords", () => {
    expect(
      otpResetSchema.safeParse({
        code: "123456",
        next: STRONG,
        confirm: STRONG,
      }).success,
    ).toBe(true);
    expect(
      otpResetSchema.safeParse({ code: "12345", next: STRONG, confirm: STRONG })
        .success,
    ).toBe(false);
    // Weak new password…
    expect(
      otpResetSchema.safeParse({
        code: "123456",
        next: "alllowercase1",
        confirm: "alllowercase1",
      }).success,
    ).toBe(false);
    // …and a mismatched pair.
    expect(
      otpResetSchema.safeParse({ code: "123456", next: STRONG, confirm: "Zz9!zz" })
        .success,
    ).toBe(false);
  });
});

describe("passwordSchema (change password)", () => {
  it("applies the policy and demands a match", () => {
    expect(
      passwordSchema.safeParse({
        current: "whatever",
        next: STRONG,
        confirm: STRONG,
      }).success,
    ).toBe(true);
    expect(
      passwordSchema.safeParse({
        current: "whatever",
        next: "weak",
        confirm: "weak",
      }).success,
    ).toBe(false);
    expect(
      passwordSchema.safeParse({
        current: "whatever",
        next: STRONG,
        confirm: "Nope#1234",
      }).success,
    ).toBe(false);
  });
});
