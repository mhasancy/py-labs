/**
 * Pure rules behind the recovery flows. If any of these loosen, either
 * sign-up collisions or recovery abuse become possible.
 */
import { describe, expect, it } from "vite-plus/test";
import {
  ADMIN_RECOVERY_COOLDOWN_MAX_MS,
  adminRecoveryCooldownMs,
  generateOtp,
  hashAdminRecoveryToken,
  hashCode,
  isPlaceholderEmail,
  maskPhone,
  normalizePhone,
  placeholderEmail,
} from "@/lib/recovery";
import {
  isSecurityQuestionKey,
  normalizeSecurityAnswer,
  validSecurityAnswer,
} from "@/lib/security-questions";
import { roleForNewAccount } from "@/lib/roles";

describe("phones", () => {
  it("normalises Bangladeshi mobile formats to +digits", () => {
    expect(normalizePhone("+880 1712-345678")).toBe("+8801712345678");
    expect(normalizePhone("+8801812-345678")).toBe("+8801812345678");
    expect(normalizePhone("00880 1912-345678")).toBe("+8801912345678");
    expect(normalizePhone("+880 (15) 212-34567")).toBe("+8801521234567");
  });

  it("rejects junk and impossible lengths", () => {
    expect(normalizePhone("call me")).toBe(null);
    expect(normalizePhone("123")).toBe(null);
    expect(normalizePhone("+880 17")).toBe(null);
    expect(normalizePhone("1".repeat(16))).toBe(null);
    expect(normalizePhone("")).toBe(null);
  });

  it("masks down to the last two digits", () => {
    expect(maskPhone("+8801712345678")).toBe("•••••78");
  });
});

describe("one-time codes", () => {
  it("generates six-digit codes that never start with zero", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateOtp();
      expect(code).toMatch(/^[1-9]\d{5}$/);
    }
  });

  it("hashes deterministically but not transparently", () => {
    expect(hashCode("123456")).toBe(hashCode("123456"));
    expect(hashCode("123456")).not.toBe("123456");
    expect(hashCode("123456")).not.toBe(hashCode("123457"));
  });

  it("separates opaque browser-grant hashes from SMS-code hashes", () => {
    expect(hashAdminRecoveryToken("opaque-token")).toBe(
      hashAdminRecoveryToken("opaque-token"),
    );
    expect(hashAdminRecoveryToken("opaque-token")).not.toBe(
      hashCode("opaque-token"),
    );
  });
});

describe("administrator recovery cooldown", () => {
  it("starts at one minute and doubles after each completed request", () => {
    expect(adminRecoveryCooldownMs(1)).toBe(60_000);
    expect(adminRecoveryCooldownMs(2)).toBe(120_000);
    expect(adminRecoveryCooldownMs(3)).toBe(240_000);
    expect(adminRecoveryCooldownMs(4)).toBe(480_000);
  });

  it("caps repeated-request waiting time at 24 hours", () => {
    expect(adminRecoveryCooldownMs(100)).toBe(
      ADMIN_RECOVERY_COOLDOWN_MAX_MS,
    );
  });
});

describe("security-question answers", () => {
  it("normalises case and whitespace before answers are hashed", () => {
    expect(normalizeSecurityAnswer("  Blue   HOUSE ")).toBe("blue house");
  });

  it("accepts only catalogue keys and useful answer lengths", () => {
    expect(isSecurityQuestionKey("first_school")).toBe(true);
    expect(isSecurityQuestionKey("made_up_question")).toBe(false);
    expect(validSecurityAnswer("ok")).toBe(true);
    expect(validSecurityAnswer("x")).toBe(false);
  });
});

describe("placeholder emails", () => {
  it("are reserved addresses derived from the username", () => {
    expect(placeholderEmail("Ada")).toBe("ada@accounts.invalid");
  });

  it("are recognised wherever they appear — and never mistaken for real ones", () => {
    expect(isPlaceholderEmail(placeholderEmail("ada"))).toBe(true);
    expect(isPlaceholderEmail("legacy@pylabs.local")).toBe(true);
    expect(isPlaceholderEmail("ada@gmail.com")).toBe(false);
    expect(isPlaceholderEmail("fakemahadi.net")).toBe(false);
    expect(isPlaceholderEmail("fakyquest.local")).toBe(false);
    expect(isPlaceholderEmail("xpylabs.local")).toBe(false);
    expect(isPlaceholderEmail(null)).toBe(false);
  });
});

describe("roles interplay", () => {
  it("public username signups are learners even on an empty database", () => {
    // No email exists at signup, so the only admin remains the operator
    // address provisioned by seed / Google linking.
    expect(roleForNewAccount("anyone@gmail.com", "operator@example.invalid")).toBe(
      "learner",
    );
  });
});
