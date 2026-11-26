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
import { XP_RULES } from "../src/lib/xp/rules";
import { INTERVALS, MASTERED_BOX } from "../src/lib/review";
import { MAX_FILE_BYTES } from "../src/lib/storage";
import { STATS } from "../src/content";

/**
 * The signup panels promise specific things. Several of those numbers are
 * written into the sentence rather than interpolated, because "10 XP" reads
 * better than a template hole, and a sentence is exactly the kind of thing
 * nobody updates when a constant changes. These tests fail instead.
 */

const ALL = [...ACCOUNT_BENEFITS, ...SIGNUP_EASE];
const PROSE = ALL.map((item) => `${item.title} ${item.body}`).join("\n");

describe("signup benefits copy", () => {
  it("quotes the XP awards the scoring module actually gives", () => {
    expect(PROSE).toContain(`${XP_RULES.lessonComplete} XP`);
    expect(PROSE).toContain(`${XP_RULES.quizPerCorrect} XP per correct answer`);
    expect(PROSE).toContain("Browser coding practice earns no assessment XP");
    expect(PROSE).not.toContain("passing an exercise 25");
  });

  it("quotes the real per-file upload limit", () => {
    const megabytes = MAX_FILE_BYTES / (1024 * 1024);
    expect(PROSE).toContain(`${megabytes} MB per file`);
  });

  it("lists the review intervals in the order the queue uses them", () => {
    const minute = 60_000;
    const spoken = [
      "ten minutes",
      "four hours",
      "a day",
      "three days",
      "a week",
    ];
    const expectedMs = [
      10 * minute,
      4 * 60 * minute,
      24 * 60 * minute,
      3 * 24 * 60 * minute,
      7 * 24 * 60 * minute,
    ];
    // The copy names the first five boxes; the last two are deliberately left
    // out because "sixteen days, thirty-five days" is not a selling point.
    expect(INTERVALS.slice(0, 5)).toEqual(expectedMs);
    expect(MASTERED_BOX).toBe(INTERVALS.length - 1);

    let cursor = -1;
    for (const phrase of spoken) {
      const at = PROSE.indexOf(phrase, cursor + 1);
      expect(at, `"${phrase}" missing or out of order`).toBeGreaterThan(cursor);
      cursor = at;
    }
  });

  it("quotes the badge count and the content totals", () => {
    expect(PROSE).toContain(`${ACHIEVEMENTS.length} badges`);
    expect(PROSE).toContain(String(STATS.lessons));
    expect(PROSE).toContain(String(STATS.exercises));
    expect(PROSE).toContain(String(STATS.questions));
    expect(PROSE).toContain(String(STATS.referenceEntries));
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
