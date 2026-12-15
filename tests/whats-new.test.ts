/** "What's new" on /guide: a short, dated list that points at real guide entries (plan V3). */
import { describe, expect, it } from "vitest";
import { guideEntries, type GuideLimits } from "@/lib/guide/entries";
import { WHATS_NEW } from "@/lib/guide/whats-new";

// limits.ts is server-only; entry ids do not depend on the numbers.
const LIMITS: GuideLimits = {
  storageMb: 100,
  uploadsPerHour: 30,
  classesTaught: 10,
  classesJoined: 10,
  classMembers: 60,
  classNameMax: 80,
  classFileShares: 200,
  classNoteShares: 200,
  classAssignments: 100,
  assignmentNoteMax: 280,
  shareCommentMax: 1000,
};
const ids = new Set(guideEntries(LIMITS).map((entry) => entry.id));

describe("WHATS_NEW", () => {
  it("holds 1 to 8 items", () => {
    expect(WHATS_NEW.length).toBeGreaterThanOrEqual(1);
    expect(WHATS_NEW.length).toBeLessThanOrEqual(8);
  });

  it("has valid dates, newest first", () => {
    for (const item of WHATS_NEW) expect(item.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const dates = WHATS_NEW.map((item) => item.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("points every item at a guide entry", () => {
    for (const item of WHATS_NEW) expect(ids.has(item.entryId), item.entryId).toBe(true);
  });

  it("uses no em dash", () => {
    for (const item of WHATS_NEW) expect(item.text).not.toContain("\u2014");
  });
});
