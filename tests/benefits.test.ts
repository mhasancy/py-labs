import { describe, expect, it, vi } from "vite-plus/test";

// `src/lib/storage.ts` is server-only, and the limit it exports is quoted in the
// copy, so the guard has to be stubbed to read the constant here.
vi.mock("server-only", () => ({}));
import {
  ACCOUNT_BENEFITS,
  SIGNUP_EASE,
} from "../src/components/signup-benefits";
import { ACHIEVEMENTS } from "../src/lib/achievements";
import { signupSchema } from "../src/lib/scoring";
import { FINAL_PASS_RATIO } from "../src/lib/assessment-contract";
import { BATCH_LIMIT_LABEL, MAX_FILES_PER_BATCH } from "../src/lib/upload-limits";

/**
 * The signup panels promise specific things. The file limit is written into
 * the sentence rather than interpolated, and a sentence is exactly the kind of
 * thing nobody updates when a constant changes. These tests fail instead.
 */

const ALL = [...ACCOUNT_BENEFITS, ...SIGNUP_EASE];
const PROSE = ALL.map((item) => `${item.title} ${item.body}`).join("\n");

describe("signup benefits copy", () => {
  it("names no XP amounts, which the XP table owns, and pays nothing for practice", () => {
    expect(PROSE).not.toMatch(/\d+\s*XP/);
    expect(PROSE).toContain("Lab practice earns none");
  });

  it("quotes the real certificate pass mark", () => {
    expect(PROSE).toContain(`pass at ${Math.round(FINAL_PASS_RATIO * 100)}%`);
  });

  it("quotes the real upload batch limits", () => {
    expect(PROSE).toContain(`up to ${MAX_FILES_PER_BATCH} files and ${BATCH_LIMIT_LABEL} at a time`);
  });

  it("quotes the badge count", () => {
    expect(PROSE).toContain(`${ACHIEVEMENTS.length} badges`);
  });

  it("promises no email address, which the signup schema must honour", () => {
    expect(PROSE).toContain("No email address");
    // If an email field is ever added to signup, the pitch becomes a lie.
    expect(Object.keys(signupSchema.shape).sort()).toEqual([
      "confirm",
      "name",
      "password",
      "username",
    ]);
  });

  it("names no landing page, because sign-up goes to Account", () => {
    // An earlier draft said a new ID lands "straight on your dashboard". signUp
    // redirects to /account, which carries the recovery-method notice, so the
    // sentence was wrong from the day it was written. Naming a destination in
    // marketing copy is a claim that has to be maintained; not naming one is
    // cheaper and stays true whichever page the redirect picks.
    expect(PROSE).not.toMatch(/land(s)? (straight )?on your dashboard/i);
  });

  it("names classes and public links, in an even count for the two-column ledger", () => {
    const titles = ACCOUNT_BENEFITS.map((item) => item.title);
    expect(titles).toContain("Classes with your teacher");
    expect(titles).toContain("Share a program with a link");
    expect(ACCOUNT_BENEFITS.length % 2).toBe(0);
  });

  it("says nothing that reads like a paid tier", () => {
    expect(PROSE).not.toMatch(/upgrade|premium|pro plan|subscription|per month/i);
  });

  it("has no empty panels and no duplicated titles", () => {
    expect(ACCOUNT_BENEFITS.length).toBeGreaterThanOrEqual(6);
    expect(SIGNUP_EASE).toHaveLength(4);
    for (const item of ALL) {
      expect(item.title.trim().length).toBeGreaterThan(0);
      expect(item.body.trim().length).toBeGreaterThan(20);
      // House style: no exclamation marks anywhere in the product copy.
      expect(item.body).not.toContain("!");
    }
    const titles = ALL.map((item) => item.title);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
